const router = require('express').Router();
const { login, createAdmin } = require('../controllers/auth.controller');

router.post('/login', login);
router.post('/admins', createAdmin); // developer-only, see controller

module.exports = router;
