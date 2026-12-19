const mongoose = require('mongoose');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const { User, ROLES } = require('../models/User');
const { OPEN_STATUSES } = Enrollment;

// Same message for an admin email and a duplicate application,
// so nobody can find out which emails exist
const GENERIC_ERROR = 'We could not submit your application';

// The body is checked by validators/apply.validator.js before this runs
const applyForCourse = async (req, res, next) => {
  try {
    // Honeypot: real people leave this hidden field empty.
    // Answer like a success, but save nothing.
    if (req.body.website) return res.status(201).json({ message: 'Application received' });

    const courseId = req.body.courseId.trim();
    const email = req.body.email.trim().toLowerCase();

    const course = await Course.findOne({ _id: courseId, status: 'published' });
    if (!course) return res.status(404).json({ message: 'Course not found' });

    let user = await User.findOne({ email });
    if (user) {
      // An admin email is rejected. An existing student is reused unchanged.
      if (user.role !== ROLES.STUDENT) return res.status(400).json({ message: GENERIC_ERROR });
    } else {
      // role is always set here on the server, never read from the request
      user = await User.create({
        firstName: req.body.firstName.trim(),
        lastName: req.body.lastName.trim(),
        email,
        phoneNumber: req.body.phoneNumber.trim(),
        role: ROLES.STUDENT,
      });
    }

        const open = await Enrollment.exists({
      user: user._id,
      course: course._id,
      status: mongoose.trusted({ $in: OPEN_STATUSES }),
    });
    if (open) return res.status(400).json({ message: GENERIC_ERROR });

    await Enrollment.create({ user: user._id, course: course._id, status: 'applied', group: null });

    // No user data in the response
    res.status(201).json({ message: 'Application received' });
  } catch (err) {
    // Double click or two requests at the same time hit the unique index
    if (err && err.code === 11000) return res.status(400).json({ message: GENERIC_ERROR });
    next(err);
  }
};

module.exports = { applyForCourse };
