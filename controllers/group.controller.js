const mongoose = require('mongoose');
const Course = require('../models/Course');
const Group = require('../models/Group');
const Enrollment = require('../models/Enrollment');
const Attendance = require('../models/Attendance');
const { parseDate, isLectureDay, calcEndDate, getLectureDates } = require('../helpers/groupDates');

// Enrollments that take a seat in a group
const SEAT_STATUSES = ['waiting', 'in_progress', 'completed'];

// Ids, bodies and query strings are checked by validators/group.validator.js before these run

const countSeats = (groupId) =>
  Enrollment.countDocuments({ group: groupId, status: mongoose.trusted({ $in: SEAT_STATUSES }) });

const withSeats = (group, seatsUsed) => ({ ...group.toObject(), seatsUsed });

const loadGroup = async (id, res) => {
  const group = await Group.findOne({ _id: id, deletedAt: null });
  if (!group) {
    res.status(404).json({ message: 'Group not found' });
    return null;
  }
  return group;
};

const createGroup = async (req, res, next) => {
  try {
    const { name, course: courseId, lecturer, startDate, lectureDays, capacity } = req.body;

    const course = await Course.findOne({ _id: courseId, status: 'published' });
    if (!course) return res.status(404).json({ message: 'Course not found' });

    const start = parseDate(startDate);
    if (!isLectureDay(start, lectureDays)) return res.status(400).json({ message: 'startDate must be a lecture day' });

    const group = await Group.create({
      name: name.trim(),
      course: course._id,
      lecturer: lecturer.trim(),
      startDate: start,
      endDate: calcEndDate(start, course.durationMonths),
      durationMonths: course.durationMonths,
      lectureDays,
      capacity,
    });

    res.status(201).json(withSeats(group, 0));
  } catch (err) {
    next(err);
  }
};

const listGroups = async (req, res, next) => {
  try {
    const { course, status } = req.query;
    const filter = { deletedAt: null };
    if (course !== undefined) filter.course = course;
    if (status !== undefined) filter.status = status;

    const groups = await Group.find(filter).sort({ startDate: -1 });

    // One query for all seat counts
    const counts = await Enrollment.aggregate([
      {
        $match: {
          group: { $in: groups.map((g) => g._id) },
          status: { $in: SEAT_STATUSES },
        },
      },
      { $group: { _id: '$group', seatsUsed: { $sum: 1 } } },
    ]);
    const seatsByGroup = new Map(counts.map((c) => [c._id.toString(), c.seatsUsed]));

    res.status(200).json(groups.map((g) => withSeats(g, seatsByGroup.get(g._id.toString()) || 0)));
  } catch (err) {
    next(err);
  }
};

const getGroup = async (req, res, next) => {
  try {
    const group = await loadGroup(req.params.id, res);
    if (!group) return;

    const enrollments = await Enrollment.find({ group: group._id }).populate(
      'user',
      'firstName lastName email phoneNumber'
    );

    const roster = enrollments.map((e) => ({
      enrollmentId: e._id,
      status: e.status,
      firstName: e.user?.firstName,
      lastName: e.user?.lastName,
      email: e.user?.email,
      phoneNumber: e.user?.phoneNumber,
    }));
    const seatsUsed = enrollments.filter((e) => SEAT_STATUSES.includes(e.status)).length;

    res.status(200).json({ ...withSeats(group, seatsUsed), roster });
  } catch (err) {
    next(err);
  }
};

const updateGroup = async (req, res, next) => {
  try {
    const group = await loadGroup(req.params.id, res);
    if (!group) return;

    if (group.status !== 'waiting') return res.status(409).json({ message: 'Only a waiting group can be edited' });

    const { name, lecturer, startDate, lectureDays, capacity } = req.body;
    const newStart = startDate !== undefined ? parseDate(startDate) : group.startDate;
    const newDays = lectureDays !== undefined ? lectureDays : group.lectureDays;

    // The new start date is checked against the lecture days saved in the group, so it needs the group
    if (!isLectureDay(newStart, newDays)) return res.status(400).json({ message: 'startDate must be a lecture day' });

    if (capacity !== undefined) {
      const seatsUsed = await countSeats(group._id);
      if (capacity < seatsUsed) {
        return res.status(409).json({ message: `capacity cannot be lower than the ${seatsUsed} seats already used` });
      }
    }

    if (name !== undefined) group.name = name.trim();
    if (lecturer !== undefined) group.lecturer = lecturer.trim();
    if (capacity !== undefined) group.capacity = capacity;
    group.startDate = newStart;
    group.lectureDays = newDays;
    group.endDate = calcEndDate(newStart, group.durationMonths);
    await group.save();

    res.status(200).json(withSeats(group, await countSeats(group._id)));
  } catch (err) {
    next(err);
  }
};

const deleteGroup = async (req, res, next) => {
  try {
    const group = await loadGroup(req.params.id, res);
    if (!group) return;
    if (group.status !== 'waiting') return res.status(409).json({ message: 'Only a waiting group can be deleted' });

    // Soft delete: the group stays in the database, marked as deleted.
    // Students go back to the applicants list first.
    // If this stops half way, clicking Delete again finishes the job.
    await Enrollment.updateMany({ group: group._id }, { $set: { status: 'applied', group: null } });
    group.deletedAt = new Date();
    await group.save();

    res.status(200).json({ message: 'Group deleted' });
  } catch (err) {
    next(err);
  }
};

const assignStudents = async (req, res, next) => {
  try {
    const group = await loadGroup(req.params.id, res);
    if (!group) return;

    const ids = req.body.enrollmentIds;

    if (group.status !== 'waiting') return res.status(409).json({ message: 'Students can only be added to a waiting group' });

    const enrollments = await Enrollment.find({ _id: mongoose.trusted({ $in: ids }) });
    if (enrollments.length !== ids.length) return res.status(404).json({ message: 'Some enrollments were not found' });

    for (const e of enrollments) {
      if (e.status !== 'applied') return res.status(409).json({ message: 'Only applied students can be added' });
      if (!e.course.equals(group.course)) {
        return res.status(409).json({ message: 'A student applied for a different course' });
      }
    }

    const seatsUsed = await countSeats(group._id);
    if (seatsUsed + ids.length > group.capacity) {
      return res.status(409).json({ message: `Not enough seats: ${group.capacity - seatsUsed} left` });
    }

    // The status condition makes sure nobody else took these students in the meantime
    const result = await Enrollment.updateMany(
      { _id: mongoose.trusted({ $in: ids }), status: 'applied' },
      { $set: { group: group._id, status: 'waiting' } }
    );
    if (result.modifiedCount !== ids.length) {
      return res.status(409).json({ message: 'Some students were changed by someone else, please try again' });
    }

    res.status(200).json(withSeats(group, seatsUsed + ids.length));
  } catch (err) {
    next(err);
  }
};

const startGroup = async (req, res, next) => {
  try {
    const group = await loadGroup(req.params.id, res);
    if (!group) return;

    // A group that was half started (status still waiting) can be started again
    if (group.status !== 'waiting') return res.status(409).json({ message: 'Only a waiting group can be started' });

    const enrollments = await Enrollment.find({
      group: group._id,
      status: mongoose.trusted({ $in: ['waiting', 'in_progress'] }),
    });
    if (!enrollments.length) return res.status(409).json({ message: 'The group needs at least 1 student' });

    // 1. Attendance grid, one row per student. Existing rows are left as they are.
    // The dates are saved as Date objects (UTC midnight), not as text
    const dates = getLectureDates(group.startDate, group.endDate, group.lectureDays);
    const existing = await Attendance.find({ enrollment: mongoose.trusted({ $in: enrollments.map((e) => e._id) }) }, 'enrollment');
    const have = new Set(existing.map((a) => a.enrollment.toString()));
    const missing = enrollments.filter((e) => !have.has(e._id.toString()));
    if (missing.length) {
      await Attendance.insertMany(
        missing.map((e) => ({
          enrollment: e._id,
          group: group._id,
          days: dates.map((date) => ({ date, presence: null })),
        })),
        { ordered: false }
      );
    }

    // 2. Students start learning
    await Enrollment.updateMany({ group: group._id, status: 'waiting' }, { $set: { status: 'in_progress' } });

    // 3. The group itself, last
    group.status = 'in_progress';
    await group.save();

    res.status(200).json(withSeats(group, await countSeats(group._id)));
  } catch (err) {
    next(err);
  }
};

const completeGroup = async (req, res, next) => {
  try {
    const group = await loadGroup(req.params.id, res);
    if (!group) return;
    if (group.status !== 'in_progress') return res.status(409).json({ message: 'Only a group in progress can be completed' });

    // Dropped students stay dropped
    await Enrollment.updateMany({ group: group._id, status: 'in_progress' }, { $set: { status: 'completed' } });

    group.status = 'completed';
    group.completedAt = new Date();
    await group.save();

    res.status(200).json(withSeats(group, await countSeats(group._id)));
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createGroup,
  listGroups,
  getGroup,
  updateGroup,
  deleteGroup,
  assignStudents,
  startGroup,
  completeGroup,
};
