const router = require('express').Router();
const authRoutes = require('./auth.routes');
const courseRoutes = require('./course.routes');
const applyRoutes = require('./apply.routes');

router.use('/auth', authRoutes);
router.use('/courses', courseRoutes);
router.use('/apply', applyRoutes);

module.exports = router;
