import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  username: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
  // Goes up when the password changes. Sessions from an earlier version stop working.
  passwordVersion: { type: Number, required: true, default: 1 },
}, { timestamps: true });

// "Sam" and "sam" count as the same username
userSchema.index({ username: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

export default mongoose.model('User', userSchema);
