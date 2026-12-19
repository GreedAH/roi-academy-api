const { validationResult } = require('express-validator');

// Runs the rules of a validator one after the other and stops at the first one that fails.
// The answer is 400 { message }, the same shape the controllers used before.
// Usage in a route: router.post('/', validate(createCourseRules), createCourse)
const validate = (rules) => async (req, res, next) => {
  for (const rule of rules) {
    await rule.run(req);
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ message: errors.array({ onlyFirstError: true })[0].msg });
    }
  }
  next();
};

module.exports = validate;
