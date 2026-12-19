const router = require('express').Router();
const {
  listCourses,
  listAllCourses,
  getCourse,
  createCourse,
  updateCourse,
} = require('../controllers/course.controller');
const { authenticate, authorize } = require('../middlewares/auth');
const { ROLES } = require('../models/User');
const validate = require('../middlewares/validate');
const { courseIdRules, createCourseRules, updateCourseRules } = require('../validators/course.validator');

// Public
router.get('/', listCourses);

// Admin: must stay above '/:id', otherwise "all" is read as an id
router.get('/all', authenticate, authorize(ROLES.ADMIN), listAllCourses);

// Public
router.get('/:id', validate(courseIdRules), getCourse);

// Admin
router.post('/', authenticate, authorize(ROLES.ADMIN), validate(createCourseRules), createCourse);
router.patch('/:id', authenticate, authorize(ROLES.ADMIN), validate(updateCourseRules), updateCourse);

module.exports = router;
