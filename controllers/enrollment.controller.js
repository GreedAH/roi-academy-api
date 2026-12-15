const mongoose = require('mongoose');
const Enrollment = require('../models/Enrollment');

// Moves one student from one status to another in a single query.
// The status in the filter makes sure nobody else changed the student in the meantime.
const changeStatus = async (req, res, next, { from, update, conflictMessage }) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: 'Invalid enrollment id' });

    const enrollment = await Enrollment.findOneAndUpdate({ _id: id, status: from }, { $set: update }, { returnDocument: 'after' });
    if (enrollment) return res.status(200).json(enrollment);

    // Not updated: it does not exist, or it is in another status
    const exists = await Enrollment.exists({ _id: id });
    if (!exists) return res.status(404).json({ message: 'Enrollment not found' });
    res.status(409).json({ message: conflictMessage });
  } catch (err) {
    next(err);
  }
};

// waiting -> applied, removed from the group
const unassign = (req, res, next) =>
  changeStatus(req, res, next, {
    from: 'waiting',
    update: { status: 'applied', group: null },
    conflictMessage: 'Only a waiting student can be removed from a group',
  });

// in_progress -> dropped. The attendance document stays.
const drop = (req, res, next) =>
  changeStatus(req, res, next, {
    from: 'in_progress',
    update: { status: 'dropped' },
    conflictMessage: 'Only a student in progress can be dropped',
  });

module.exports = { unassign, drop };
