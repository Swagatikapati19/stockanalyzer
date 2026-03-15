const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const UserSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  regionPreference: { type: String, enum: ['US', 'EU', 'BOTH'], default: 'BOTH' },
  riskProfile: { type: String, enum: ['conservative', 'moderate', 'aggressive'], default: 'moderate' },
  watchlist: [{ type: String }],
  createdAt: { type: Date, default: Date.now },
  passwordResetToken:   { type: String },
  passwordResetExpires: { type: Date },
});

// Hash password before save
UserSchema.pre('save', async function (next) {
  if (!this.isModified('passwordHash')) return next();
  const salt = await bcrypt.genSalt(10);
  this.passwordHash = await bcrypt.hash(this.passwordHash, salt);
  next();
});

// Compare password method
UserSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

module.exports = mongoose.model('User', UserSchema);
