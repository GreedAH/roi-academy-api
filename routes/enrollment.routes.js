const router = require('express').Router();
const { authenticate, authorize } = require('../middlewares/auth');
const { ROLES } = require('../models/User');
const { listEnrollments, unassign, drop, reject } = require('../controllers/enrollment.controller');

router.use(authenticate, authorize(ROLES.ADMIN));

router.get('/', listEnrollments);
router.post('/:id/unassign', unassign);
router.post('/:id/drop', drop);
router.post('/:id/reject', reject);

module.exports = router;
