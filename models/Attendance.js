const mongoose = require('mongoose');

// One document per student (enrollment). `days` has one entry per lecture date.
// presence: true = present, false = absent, null = not marked yet
const attendanceSchema = new mongoose.Schema(
  {
    enrollment: { type: mongoose.Schema.Types.ObjectId, ref: 'Enrollment', required: true, unique: true },
    group: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true, index: true },
    days: [
      {
        _id: false,
        date: { type: Date, required: true }, // UTC midnight. The API still sends and receives "YYYY-MM-DD"
        presence: { type: Boolean, default: null },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Attendance', attendanceSchema);
