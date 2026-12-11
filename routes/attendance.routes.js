const router = require('express').Router();
const { authenticate, authorize } = require('../middlewares/auth');
const { ROLES } = require('../models/User');
const { markOne } = require('../controllers/attendance.controller');

router.use(authenticate, authorize(ROLES.ADMIN));

router.patch('/:enrollmentId', markOne);

module.exports = router;
