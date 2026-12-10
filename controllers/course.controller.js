const mongoose = require('mongoose');
const Course = require('../models/Course');
const { COURSE_STATUSES } = Course;

const ALLOWED_FIELDS = ['title', 'description', 'durationMonths', 'status'];

// Returns an error message, or null if the body is valid
const validateBody = (body, isUpdate) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return 'Body must be a JSON object';

  const keys = Object.keys(body);
  const unknown = keys.filter((key) => !ALLOWED_FIELDS.includes(key));
  if (unknown.length) return `Unknown fields: ${unknown.join(', ')}`;
  if (isUpdate && !keys.length) return 'No fields to update';

  for (const field of ['title', 'description']) {
    if (isUpdate && body[field] === undefined) continue;
    if (typeof body[field] !== 'string' || !body[field].trim()) return `${field} is required`;
  }

  const { durationMonths, status } = body;
  if (!isUpdate || durationMonths !== undefined) {
    if (!Number.isInteger(durationMonths) || durationMonths < 1 || durationMonths > 12) {
      return 'durationMonths must be a whole number from 1 to 12';
    }
  }
  if (status !== undefined && !COURSE_STATUSES.includes(status)) {
    return `status must be one of: ${COURSE_STATUSES.join(', ')}`;
  }
  return null;
};

const toPublic = (course) => ({
  id: course._id.toString(),
  title: course.title,
  description: course.description,
  durationMonths: course.durationMonths,
});

const listCourses = async (req, res, next) => {
  try {
    const courses = await Course.find({ status: 'published' }).sort({ createdAt: -1 });
    res.status(200).json(courses.map(toPublic));
  } catch (err) {
    next(err);
  }
};

const listAllCourses = async (req, res, next) => {
  try {
    const courses = await Course.find().sort({ createdAt: -1 });
    res.status(200).json(courses);
  } catch (err) {
    next(err);
  }
};

const getCourse = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: 'Invalid course id' });

    const course = await Course.findOne({ _id: id, status: 'published' });
    if (!course) return res.status(404).json({ message: 'Course not found' });

    res.status(200).json(toPublic(course));
  } catch (err) {
    next(err);
  }
};

const createCourse = async (req, res, next) => {
  try {
    const error = validateBody(req.body, false);
    if (error) return res.status(400).json({ message: error });

    const course = await Course.create(req.body);
    res.status(201).json(course);
  } catch (err) {
    next(err);
  }
};

const updateCourse = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: 'Invalid course id' });

    const error = validateBody(req.body, true);
    if (error) return res.status(400).json({ message: error });

    const course = await Course.findByIdAndUpdate(id, req.body, {
      returnDocument: 'after',
      runValidators: true,
    });
    if (!course) return res.status(404).json({ message: 'Course not found' });

    res.status(200).json(course);
  } catch (err) {
    next(err);
  }
};

module.exports = { listCourses, listAllCourses, getCourse, createCourse, updateCourse };
