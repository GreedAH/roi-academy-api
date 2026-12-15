const mongoose = require('mongoose');
const Course = require('../models/Course');
const Group = require('../models/Group');
const Enrollment = require('../models/Enrollment');
const Attendance = require('../models/Attendance');
const { GROUP_STATUSES } = Group;
const { LECTURE_DAYS, parseDate, formatDate, isLectureDay, calcEndDate, getLectureDates } = require('../helpers/groupDates');

// Enrollments that take a seat in a group
const SEAT_STATUSES = ['waiting', 'in_progress', 'completed'];

const CREATE_FIELDS = ['name', 'course', 'lecturer', 'startDate', 'lectureDays', 'capacity'];
const UPDATE_FIELDS = ['name', 'lecturer', 'startDate', 'lectureDays', 'capacity'];

const isObject = (body) => body && typeof body === 'object' && !Array.isArray(body);
const isText = (value) => typeof value === 'string' && value.trim().length > 0;

const countSeats = (groupId) =>
  Enrollment.countDocuments({ group: groupId, status: mongoose.trusted({ $in: SEAT_STATUSES }) });

const withSeats = (group, seatsUsed) => ({ ...group.toObject(), seatsUsed });

// Checks the fields that can be sent. Returns an error message, or null.
const validateFields = (body, allowed, isUpdate) => {
  if (!isObject(body)) return 'Body must be a JSON object';
  const keys = Object.keys(body);
  const unknown = keys.filter((key) => !allowed.includes(key));
  if (unknown.length) return `Unknown fields: ${unknown.join(', ')}`;
  if (isUpdate && !keys.length) return 'No fields to update';

  const has = (field) => !isUpdate || body[field] !== undefined;

  for (const field of ['name', 'lecturer']) {
    if (has(field) && !isText(body[field])) return `${field} is required`;
  }
  if (has('startDate') && !parseDate(body.startDate)) return 'startDate must be a valid date (YYYY-MM-DD)';
  if (has('lectureDays')) {
    const days = body.lectureDays;
    const valid =
      Array.isArray(days) && days.length === 2 && days[0] !== days[1] && days.every((d) => LECTURE_DAYS.includes(d));
    if (!valid) return `lectureDays must be 2 different days from: ${LECTURE_DAYS.join(', ')}`;
  }
  if (has('capacity') && (!Number.isInteger(body.capacity) || body.capacity < 1)) {
    return 'capacity must be a whole number, 1 or more';
  }
  if (!isUpdate && !mongoose.isValidObjectId(body.course)) return 'course must be a valid id';
  return null;
};

const loadGroup = async (id, res) => {
  if (!mongoose.isValidObjectId(id)) {
    res.status(400).json({ message: 'Invalid group id' });
    return null;
  }
  const group = await Group.findOne({ _id: id, deletedAt: null });
  if (!group) {
    res.status(404).json({ message: 'Group not found' });
    return null;
  }
  return group;
};

const createGroup = async (req, res, next) => {
  try {
    const error = validateFields(req.body, CREATE_FIELDS, false);
    if (error) return res.status(400).json({ message: error });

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
    if (course !== undefined) {
      if (typeof course !== 'string' || !mongoose.isValidObjectId(course)) {
        return res.status(400).json({ message: 'Invalid course id' });
      }
      filter.course = course;
    }
    if (status !== undefined) {
      if (!GROUP_STATUSES.includes(status)) {
        return res.status(400).json({ message: `status must be one of: ${GROUP_STATUSES.join(', ')}` });
      }
      filter.status = status;
    }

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

    const error = validateFields(req.body, UPDATE_FIELDS, true);
    if (error) return res.status(400).json({ message: error });
    if (group.status !== 'waiting') return res.status(409).json({ message: 'Only a waiting group can be edited' });

    const { name, lecturer, startDate, lectureDays, capacity } = req.body;
    const newStart = startDate !== undefined ? parseDate(startDate) : group.startDate;
    const newDays = lectureDays !== undefined ? lectureDays : group.lectureDays;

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

    const body = req.body;
    if (!isObject(body)) return res.status(400).json({ message: 'Body must be a JSON object' });
    const unknown = Object.keys(body).filter((key) => key !== 'enrollmentIds');
    if (unknown.length) return res.status(400).json({ message: `Unknown fields: ${unknown.join(', ')}` });

    const ids = body.enrollmentIds;
    if (!Array.isArray(ids) || !ids.length) return res.status(400).json({ message: 'enrollmentIds must be a non-empty list' });
    if (!ids.every((id) => typeof id === 'string' && mongoose.isValidObjectId(id))) {
      return res.status(400).json({ message: 'enrollmentIds must be valid ids' });
    }
    if (new Set(ids).size !== ids.length) return res.status(400).json({ message: 'enrollmentIds has duplicates' });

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
    const dates = getLectureDates(group.startDate, group.endDate, group.lectureDays).map(formatDate);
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
