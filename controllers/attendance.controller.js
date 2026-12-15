const mongoose = require('mongoose');
const Group = require('../models/Group');
const Enrollment = require('../models/Enrollment');
const Attendance = require('../models/Attendance');
const { parseDate, formatDate, getLectureDates } = require('../helpers/groupDates');

const isObject = (body) => body && typeof body === 'object' && !Array.isArray(body);
const isPresence = (value) => value === true || value === false || value === null;

// Grid for one group: the lecture dates and one row per student
const getGroupAttendance = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: 'Invalid group id' });
    const group = await Group.findOne({ _id: id, deletedAt: null });
    if (!group) return res.status(404).json({ message: 'Group not found' });

    // Before Start there is no grid yet
    if (group.status === 'waiting') return res.status(200).json({ dates: [], rows: [] });

    const dates = getLectureDates(group.startDate, group.endDate, group.lectureDays).map(formatDate);

    const records = await Attendance.find({ group: group._id }).populate({
      path: 'enrollment',
      select: 'user status',
      populate: { path: 'user', select: 'firstName lastName' },
    });

    const rows = records.map((r) => ({
      enrollmentId: r.enrollment?._id,
      firstName: r.enrollment?.user?.firstName,
      lastName: r.enrollment?.user?.lastName,
      enrollmentStatus: r.enrollment?.status,
      days: r.days,
    }));

    res.status(200).json({ dates, rows });
  } catch (err) {
    next(err);
  }
};

// Marks must be possible only while the group is in progress
const requireInProgress = (group, res) => {
  if (group.status !== 'in_progress') {
    res.status(409).json({ message: 'Attendance can only be marked while the group is in progress' });
    return false;
  }
  return true;
};

// One cell: { date, presence }
const markOne = async (req, res, next) => {
  try {
    const { enrollmentId } = req.params;
    if (!mongoose.isValidObjectId(enrollmentId)) return res.status(400).json({ message: 'Invalid enrollment id' });

    const body = req.body;
    if (!isObject(body)) return res.status(400).json({ message: 'Body must be a JSON object' });
    const unknown = Object.keys(body).filter((key) => !['date', 'presence'].includes(key));
    if (unknown.length) return res.status(400).json({ message: `Unknown fields: ${unknown.join(', ')}` });
    if (!parseDate(body.date)) return res.status(400).json({ message: 'date must be a valid date (YYYY-MM-DD)' });
    if (!isPresence(body.presence)) return res.status(400).json({ message: 'presence must be true, false or null' });

    const enrollment = await Enrollment.findById(enrollmentId);
    if (!enrollment) return res.status(404).json({ message: 'Student not found' });
    const group = enrollment.group && (await Group.findOne({ _id: enrollment.group, deletedAt: null }));
    if (!group) return res.status(404).json({ message: 'Student not found in the grid' });
    if (!requireInProgress(group, res)) return;

    // Positional update: changes only the one day that matches
    const result = await Attendance.updateOne(
      { enrollment: enrollment._id, 'days.date': body.date },
      { $set: { 'days.$.presence': body.presence } }
    );
    if (result.matchedCount === 0) return res.status(404).json({ message: 'Student or date not found in the grid' });

    res.status(200).json({ enrollmentId: enrollment._id, date: body.date, presence: body.presence });
  } catch (err) {
    next(err);
  }
};

// A whole lecture day: [{ enrollmentId, presence }]
const markDay = async (req, res, next) => {
  try {
    const { id, date } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: 'Invalid group id' });
    if (!parseDate(date)) return res.status(400).json({ message: 'date must be a valid date (YYYY-MM-DD)' });

    const body = req.body;
    if (!Array.isArray(body) || !body.length) return res.status(400).json({ message: 'Body must be a non-empty list' });
    for (const item of body) {
      if (!isObject(item) || Object.keys(item).some((key) => !['enrollmentId', 'presence'].includes(key))) {
        return res.status(400).json({ message: 'Each item must have only enrollmentId and presence' });
      }
      if (typeof item.enrollmentId !== 'string' || !mongoose.isValidObjectId(item.enrollmentId)) {
        return res.status(400).json({ message: 'enrollmentId must be a valid id' });
      }
      if (!isPresence(item.presence)) return res.status(400).json({ message: 'presence must be true, false or null' });
    }
    if (new Set(body.map((i) => i.enrollmentId)).size !== body.length) {
      return res.status(400).json({ message: 'enrollmentId appears more than once' });
    }

    const group = await Group.findOne({ _id: id, deletedAt: null });
    if (!group) return res.status(404).json({ message: 'Group not found' });

    const lectureDates = getLectureDates(group.startDate, group.endDate, group.lectureDays).map(formatDate);
    if (!lectureDates.includes(date)) return res.status(400).json({ message: 'date is not a lecture date of this group' });

    if (!requireInProgress(group, res)) return;

    // Every student must belong to this group
    const members = await Attendance.find(
      { group: group._id, enrollment: mongoose.trusted({ $in: body.map((i) => i.enrollmentId) }) },
      'enrollment'
    );
    if (members.length !== body.length) {
      return res.status(400).json({ message: 'Some students do not belong to this group' });
    }

    await Attendance.bulkWrite(
      body.map((item) => ({
        updateOne: {
          filter: { enrollment: item.enrollmentId, group: group._id, 'days.date': date },
          update: { $set: { 'days.$.presence': item.presence } },
        },
      }))
    );

    res.status(200).json({ date, updated: body.length });
  } catch (err) {
    next(err);
  }
};

module.exports = { getGroupAttendance, markOne, markDay };
