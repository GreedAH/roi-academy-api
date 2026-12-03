const mongoose = require('mongoose');

const ROLES = Object.freeze({ ADMIN: 'admin', STUDENT: 'student' });

// One collection for admins and students. Students never log in (no passwordHash).
// Login queries must always filter { role: 'admin' }; the apply endpoint sets role: 'student' server-side.
// phoneNumber being required for students is validated at the API layer, not here.
const userSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phoneNumber: { type: String, trim: true },
    birthday: { type: Date },
    role: { type: String, enum: Object.values(ROLES), required: true },
    passwordHash: { type: String, select: false },
  },
  { timestamps: true }
);

module.exports = { User: mongoose.model('User', userSchema), ROLES };
