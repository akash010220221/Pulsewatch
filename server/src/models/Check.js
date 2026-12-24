import mongoose from 'mongoose';

const RETENTION_SECONDS = 30 * 24 * 60 * 60;

const checkSchema = new mongoose.Schema(
  {
    monitorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Monitor', required: true },
    checkedAt: { type: Date, required: true },
    ok: { type: Boolean, required: true },
    statusCode: { type: Number, default: null },
    responseTimeMs: { type: Number, default: null },
    error: { type: String, default: null },
  },
  { versionKey: false },
);

checkSchema.index({ monitorId: 1, checkedAt: -1 });
// MongoDB deletes checks once they are older than this.
checkSchema.index({ checkedAt: 1 }, { expireAfterSeconds: RETENTION_SECONDS });

export default mongoose.model('Check', checkSchema);
