const router = require('express').Router();
const { authenticate, authorize } = require('../middlewares/auth');
const { ROLES } = require('../models/User');
const { unassign, drop } = require('../controllers/enrollment.controller');

router.use(authenticate, authorize(ROLES.ADMIN));

router.post('/:id/unassign', unassign);
router.post('/:id/drop', drop);

module.exports = router;
