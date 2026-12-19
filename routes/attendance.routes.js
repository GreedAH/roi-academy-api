const router = require('express').Router();
const { authenticate, authorize } = require('../middlewares/auth');
const { ROLES } = require('../models/User');
const { markOne } = require('../controllers/attendance.controller');
const validate = require('../middlewares/validate');
const { markOneRules } = require('../validators/attendance.validator');

router.use(authenticate, authorize(ROLES.ADMIN));

router.patch('/:enrollmentId', validate(markOneRules), markOne);

module.exports = router;
