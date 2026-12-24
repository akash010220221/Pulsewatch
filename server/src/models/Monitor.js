import mongoose from 'mongoose';

// An outage is confirmed, and an incident opened, at this many failures in a row.
export const FAILURE_THRESHOLD = 3;

const monitorSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true },
    url: { type: String, required: true },
    isActive: { type: Boolean, default: true },
    isPublic: { type: Boolean, default: false },
    consecutiveFailures: { type: Number, default: 0 },
    lastCheckedAt: { type: Date, default: null },
    lastResponseTimeMs: { type: Number, default: null },
    lastError: { type: String, default: null },
  },
  { timestamps: true },
);

monitorSchema.index({ userId: 1, createdAt: -1 });

// Worked out from the stored results, so it cannot disagree with them.
monitorSchema.virtual('state').get(function getState() {
  if (!this.isActive) return 'paused';
  if (!this.lastCheckedAt) return 'pending';
  if (this.consecutiveFailures >= FAILURE_THRESHOLD) return 'down';
  return this.consecutiveFailures > 0 ? 'failing' : 'up';
});

export default mongoose.model('Monitor', monitorSchema);
