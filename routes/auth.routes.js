const router = require('express').Router();
const { login, createAdmin } = require('../controllers/auth.controller');
const validate = require('../middlewares/validate');
const requireAdminSecret = require('../middlewares/adminSecret');
const { loginRules, createAdminRules } = require('../validators/auth.validator');

router.post('/login', validate(loginRules), login);
router.post('/admins', requireAdminSecret, validate(createAdminRules), createAdmin); // developer-only, see controller

module.exports = router;
