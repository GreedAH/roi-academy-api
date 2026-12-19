const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const { applyForCourse } = require('../controllers/apply.controller');
const validate = require('../middlewares/validate');
const { applyRules } = require('../validators/apply.validator');

// Stricter than the global limiter: 5 applications per 15 minutes per IP
const applyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests, please try again later' },
});

// Public
router.post('/', applyLimiter, validate(applyRules), applyForCourse);

module.exports = router;