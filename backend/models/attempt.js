import mongoose from 'mongoose';

const attemptSchema = new mongoose.Schema({
  _id: String,
  count: { type: Number, required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
});

export default mongoose.model('Attempt', attemptSchema);
