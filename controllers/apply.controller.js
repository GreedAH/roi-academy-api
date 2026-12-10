const mongoose = require('mongoose');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const { User, ROLES } = require('../models/User');
const { OPEN_STATUSES } = Enrollment;

const ALLOWED_FIELDS = ['courseId', 'firstName', 'lastName', 'email', 'phoneNumber', 'consent', 'website'];

// Max lengths
const MAX = { firstName: 50, lastName: 50, email: 254, phoneNumber: 30 };
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Same message for an admin email and a duplicate application,
// so nobody can find out which emails exist
const GENERIC_ERROR = 'We could not submit your application';

// Returns an error message, or null if the body is valid
const validateBody = (body) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return 'Body must be a JSON object';

  const unknown = Object.keys(body).filter((key) => !ALLOWED_FIELDS.includes(key));
  if (unknown.length) return `Unknown fields: ${unknown.join(', ')}`;

  for (const field of ['courseId', 'firstName', 'lastName', 'email', 'phoneNumber']) {
    if (typeof body[field] !== 'string' || !body[field].trim()) return `${field} is required`;
  }

  for (const [field, max] of Object.entries(MAX)) {
    if (body[field].trim().length > max) return `${field} must be at most ${max} characters`;
  }

  if (!mongoose.isValidObjectId(body.courseId.trim())) return 'Invalid course id';
  if (!EMAIL_REGEX.test(body.email.trim())) return 'email must be a valid email address';
  if (body.consent !== true) return 'consent must be true';
  if (body.website !== undefined && typeof body.website !== 'string') return 'website must be a string';

  return null;
};

const applyForCourse = async (req, res, next) => {
  try {
    const error = validateBody(req.body);
    if (error) return res.status(400).json({ message: error });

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
