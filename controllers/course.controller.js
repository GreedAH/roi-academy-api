const mongoose = require('mongoose');
const { z } = require('zod');
const Course = require('../models/Course');
const { COURSE_STATUSES } = Course;

// strictObject rejects unknown fields
const createSchema = z.strictObject({
  title: z.string().trim().min(1),
  description: z.string().trim().min(1),
  durationMonths: z.number().int().min(1).max(12),
  status: z.enum(COURSE_STATUSES).optional(),
});

const updateSchema = createSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, { message: 'No fields to update' });

const toPublic = (course) => ({
  id: course._id.toString(),
  title: course.title,
  description: course.description,
  durationMonths: course.durationMonths,
});

const validationError = (res, error) =>
  res.status(400).json({
    message: 'Validation failed',
    errors: error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
  });

const listCourses = async (req, res, next) => {
  try {
    const courses = await Course.find({ status: 'published' }).sort({ createdAt: -1 });
    res.status(200).json(courses.map(toPublic));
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
    const result = createSchema.safeParse(req.body);
    if (!result.success) return validationError(res, result.error);

    const course = await Course.create(result.data);
    res.status(201).json(course);
  } catch (err) {
    next(err);
  }
};

const updateCourse = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: 'Invalid course id' });

    const result = updateSchema.safeParse(req.body);
    if (!result.success) return validationError(res, result.error);

    const course = await Course.findByIdAndUpdate(id, result.data, {
      returnDocument: 'after',
      runValidators: true,
    });
    if (!course) return res.status(404).json({ message: 'Course not found' });

    res.status(200).json(course);
  } catch (err) {
    next(err);
  }
};

module.exports = { listCourses, getCourse, createCourse, updateCourse };
