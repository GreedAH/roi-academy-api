const router = require('express').Router();
const { authenticate, authorize } = require('../middlewares/auth');
const { ROLES } = require('../models/User');
const { listEnrollments, unassign, drop, reject } = require('../controllers/enrollment.controller');
const validate = require('../middlewares/validate');
const { listEnrollmentsRules, enrollmentIdRules } = require('../validators/enrollment.validator');

router.use(authenticate, authorize(ROLES.ADMIN));

router.get('/', validate(listEnrollmentsRules), listEnrollments);
router.post('/:id/unassign', validate(enrollmentIdRules), unassign);
router.post('/:id/drop', validate(enrollmentIdRules), drop);
router.post('/:id/reject', validate(enrollmentIdRules), reject);

module.exports = router;
