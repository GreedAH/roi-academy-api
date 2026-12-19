const Course = require('../models/Course');

// Ids and bodies are checked by validators/course.validator.js before these run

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

    const course = await Course.findOne({ _id: id, status: 'published' });
    if (!course) return res.status(404).json({ message: 'Course not found' });

    res.status(200).json(toPublic(course));
  } catch (err) {
    next(err);
  }
};

const createCourse = async (req, res, next) => {
  try {
    const course = await Course.create(req.body);
    res.status(201).json(course);
  } catch (err) {
    next(err);
  }
};

const updateCourse = async (req, res, next) => {
  try {
    const { id } = req.params;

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
