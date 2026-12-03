const mongoose = require('mongoose');

// Reject filters like { email: { $ne: null } } coming from user input.
mongoose.set('sanitizeFilter', true);

async function connectToDatabase() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log(`MongoDB connected: ${mongoose.connection.name}`);
}

module.exports = connectToDatabase;
