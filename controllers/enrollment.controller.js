const mongoose = require('mongoose');
const Enrollment = require('../models/Enrollment');

const loadEnrollment = async (id, res) => {
  if (!mongoose.isValidObjectId(id)) {
    res.status(400).json({ message: 'Invalid enrollment id' });
    return null;
  }
  const enrollment = await Enrollment.findById(id);
  if (!enrollment) {
    res.status(404).json({ message: 'Enrollment not found' });
    return null;
  }
  return enrollment;
};

// waiting -> applied, removed from the group
const unassign = async (req, res, next) => {
  try {
    const enrollment = await loadEnrollment(req.params.id, res);
    if (!enrollment) return;
    if (enrollment.status !== 'waiting') return res.status(409).json({ message: 'Only a waiting student can be removed from a group' });

    enrollment.status = 'applied';
    enrollment.group = null;
    await enrollment.save();

    res.status(200).json(enrollment);
  } catch (err) {
    next(err);
  }
};

// in_progress -> dropped. The attendance document stays.
const drop = async (req, res, next) => {
  try {
    const enrollment = await loadEnrollment(req.params.id, res);
    if (!enrollment) return;
    if (enrollment.status !== 'in_progress') return res.status(409).json({ message: 'Only a student in progress can be dropped' });

    enrollment.status = 'dropped';
    await enrollment.save();

    res.status(200).json(enrollment);
  } catch (err) {
    next(err);
  }
};

module.exports = { unassign, drop };
