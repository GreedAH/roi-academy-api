const mongoose = require('mongoose');
const Group = require('../models/Group');
const Enrollment = require('../models/Enrollment');
const Attendance = require('../models/Attendance');
const { parseDate, formatDate, getLectureDates } = require('../helpers/groupDates');

// Ids, dates and bodies are checked by validators/attendance.validator.js before these run

// Grid for one group: the lecture dates and one row per student
const getGroupAttendance = async (req, res, next) => {
  try {
    const { id } = req.params;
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
      // Dates are saved as Date, but the API keeps sending "YYYY-MM-DD"
      days: r.days.map((d) => ({ date: formatDate(d.date), presence: d.presence })),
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
    const body = req.body;

    const enrollment = await Enrollment.findById(enrollmentId);
    if (!enrollment) return res.status(404).json({ message: 'Student not found' });
    const group = enrollment.group && (await Group.findOne({ _id: enrollment.group, deletedAt: null }));
    if (!group) return res.status(404).json({ message: 'Student not found in the grid' });
    if (!requireInProgress(group, res)) return;

    // The body has "YYYY-MM-DD" (already checked), the database has a Date
    const date = parseDate(body.date);

    // Positional update: changes only the one day that matches
    const result = await Attendance.updateOne(
      { enrollment: enrollment._id, 'days.date': date },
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
    const body = req.body;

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

    // The URL has "YYYY-MM-DD", the database has a Date
    const day = parseDate(date);

    await Attendance.bulkWrite(
      body.map((item) => ({
        updateOne: {
          filter: { enrollment: item.enrollmentId, group: group._id, 'days.date': day },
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
