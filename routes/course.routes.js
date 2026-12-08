const router = require('express').Router();
const {
  listCourses,
  getCourse,
  createCourse,
  updateCourse,
} = require('../controllers/course.controller');
const { authenticate, authorize } = require('../middlewares/auth');
const { ROLES } = require('../models/User');

// Public
router.get('/', listCourses);
router.get('/:id', getCourse);

// Admin
router.post('/', authenticate, authorize(ROLES.ADMIN), createCourse);
router.patch('/:id', authenticate, authorize(ROLES.ADMIN), updateCourse);

module.exports = router;