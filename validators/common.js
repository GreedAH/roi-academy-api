const { body, param } = require('express-validator');

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isNonEmptyString = (value) => typeof value === 'string' && value.trim() !== '';
const isWholeNumber = (min, max = Infinity) => (value) => Number.isInteger(value) && value >= min && value <= max;

// The body must be a JSON object
const bodyIsObject = body().custom(isObject).withMessage('Body must be a JSON object');

// Only these fields may be sent
const onlyFields = (allowed) =>
  body().custom((value) => {
    const unknown = Object.keys(value).filter((key) => !allowed.includes(key));
    if (unknown.length) throw new Error(`Unknown fields: ${unknown.join(', ')}`);
    return true;
  });

// For updates: at least one field must be sent
const atLeastOneField = body().custom((value) => Object.keys(value).length > 0).withMessage('No fields to update');

// A text field that cannot be empty. With optional: true it is checked only when it is sent (updates).
const requiredText = (field, { optional = false } = {}) => {
  const chain = optional ? body(field).optional() : body(field);
  return chain
    .isString().withMessage(`${field} is required`)
    .bail()
    .trim()
    .notEmpty().withMessage(`${field} is required`);
};

// A MongoDB id in the body (a text, so a list of ids cannot slip through)
const idField = (field, message) =>
  body(field).isString().withMessage(message).bail().isMongoId().withMessage(message);

// A MongoDB id in the URL, for example /groups/:id
const idParam = (name, message) => param(name).isMongoId().withMessage(message);

module.exports = {
  isObject,
  isNonEmptyString,
  isWholeNumber,
  bodyIsObject,
  onlyFields,
  atLeastOneField,
  requiredText,
  idField,
  idParam,
};
