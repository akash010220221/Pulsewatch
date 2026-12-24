import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, trim: true, lowercase: true, unique: true },
    passwordHash: { type: String, required: true, select: false },
    // Public status page address. Random, so it reveals nothing about the user.
    statusSlug: {
      type: String,
      required: true,
      unique: true,
      default: () => randomBytes(12).toString('hex'),
    },
  },
  { timestamps: true },
);

export default mongoose.model('User', userSchema);
