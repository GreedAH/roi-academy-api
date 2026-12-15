const router = require('express').Router();
const { authenticate, authorize } = require('../middlewares/auth');
const { ROLES } = require('../models/User');
const group = require('../controllers/group.controller');
const attendance = require('../controllers/attendance.controller');

// Everything here is admin only
router.use(authenticate, authorize(ROLES.ADMIN));

router.post('/', group.createGroup);
router.get('/', group.listGroups);
router.get('/:id', group.getGroup);
router.patch('/:id', group.updateGroup);
router.delete('/:id', group.deleteGroup);
router.post('/:id/assign', group.assignStudents);
router.post('/:id/start', group.startGroup);
router.post('/:id/complete', group.completeGroup);

router.get('/:id/attendance', attendance.getGroupAttendance);
router.put('/:id/attendance/:date', attendance.markDay);

module.exports = router;
