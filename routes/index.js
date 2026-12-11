const router = require('express').Router();
const authRoutes = require('./auth.routes');
const courseRoutes = require('./course.routes');
const applyRoutes = require('./apply.routes');
const groupRoutes = require('./group.routes');
const enrollmentRoutes = require('./enrollment.routes');
const attendanceRoutes = require('./attendance.routes');

router.use('/auth', authRoutes);
router.use('/courses', courseRoutes);
router.use('/apply', applyRoutes);
router.use('/groups', groupRoutes);
router.use('/enrollments', enrollmentRoutes);
router.use('/attendance', attendanceRoutes);

module.exports = router;