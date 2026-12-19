const router = require('express').Router();
const { authenticate, authorize } = require('../middlewares/auth');
const { ROLES } = require('../models/User');
const group = require('../controllers/group.controller');
const attendance = require('../controllers/attendance.controller');
const validate = require('../middlewares/validate');
const {
  groupIdRules,
  createGroupRules,
  updateGroupRules,
  listGroupsRules,
  assignStudentsRules,
} = require('../validators/group.validator');
const { markDayRules } = require('../validators/attendance.validator');

// Everything here is admin only
router.use(authenticate, authorize(ROLES.ADMIN));

router.post('/', validate(createGroupRules), group.createGroup);
router.get('/', validate(listGroupsRules), group.listGroups);
router.get('/:id', validate(groupIdRules), group.getGroup);
router.patch('/:id', validate(updateGroupRules), group.updateGroup);
router.delete('/:id', validate(groupIdRules), group.deleteGroup);
router.post('/:id/assign', validate(assignStudentsRules), group.assignStudents);
router.post('/:id/start', validate(groupIdRules), group.startGroup);
router.post('/:id/complete', validate(groupIdRules), group.completeGroup);

router.get('/:id/attendance', validate(groupIdRules), attendance.getGroupAttendance);
router.put('/:id/attendance/:date', validate(markDayRules), attendance.markDay);

module.exports = router;
