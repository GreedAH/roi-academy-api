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

// Public
router.get('/', listCourses);

// Admin: must stay above '/:id', otherwise "all" is read as an id
router.get('/all', authenticate, authorize(ROLES.ADMIN), listAllCourses);

// Public
router.get('/:id', getCourse);

// Admin
router.post('/', authenticate, authorize(ROLES.ADMIN), createCourse);
router.patch('/:id', authenticate, authorize(ROLES.ADMIN), updateCourse);

module.exports = router;
