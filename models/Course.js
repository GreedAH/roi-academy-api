const mongoose = require('mongoose');

const COURSE_STATUSES = ['draft', 'published', 'archived'];

const courseSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    durationMonths: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
      validate: { validator: Number.isInteger, message: 'durationMonths must be an integer' },
    },
    status: { type: String, enum: COURSE_STATUSES, default: 'draft' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Course', courseSchema);
module.exports.COURSE_STATUSES = COURSE_STATUSES;
