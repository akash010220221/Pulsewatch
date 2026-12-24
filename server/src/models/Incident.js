import mongoose from 'mongoose';

const incidentSchema = new mongoose.Schema(
  {
    // Copied from the monitor so incidents can be scoped to a user directly.
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    monitorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Monitor', required: true },
    status: { type: String, enum: ['open', 'resolved'], default: 'open', required: true },
    openedAt: { type: Date, required: true },
    acknowledgedAt: { type: Date, default: null },
    resolvedAt: { type: Date, default: null },
    cause: { type: String, default: null },
  },
  { timestamps: true },
);

// At most one open incident per monitor.
incidentSchema.index(
  { monitorId: 1 },
  { unique: true, partialFilterExpression: { status: 'open' } },
);
incidentSchema.index({ userId: 1, openedAt: -1 });
incidentSchema.index({ monitorId: 1, openedAt: -1 });

export default mongoose.model('Incident', incidentSchema);
