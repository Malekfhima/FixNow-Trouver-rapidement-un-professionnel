import mongoose from 'mongoose';

export const REQUEST_STATUSES = [
  'pending',
  'accepted',
  'declined',
  'quoted',
  'inProgress',
  'completed',
  'cancelled',
];

const serviceRequestSchema = new mongoose.Schema(
  {
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    professional: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category' },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    photos: { type: [String], default: [] },
    address: { type: String, required: true, trim: true, maxlength: 250 },
    scheduledDate: { type: Date },
    budget: { type: Number, min: 0, max: 1000000 },
    quotePrice: { type: Number, min: 0, max: 1000000 },
    quoteNote: { type: String, trim: true, maxlength: 1000 },
    status: { type: String, enum: REQUEST_STATUSES, default: 'pending', index: true },
    statusHistory: [
      {
        status: { type: String, enum: REQUEST_STATUSES },
        by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        at: { type: Date, default: Date.now },
      },
    ],
    reviewed: { type: Boolean, default: false },
  },
  { timestamps: true },
);

serviceRequestSchema.index({ client: 1, createdAt: -1 });
serviceRequestSchema.index({ professional: 1, createdAt: -1 });

export const ServiceRequest = mongoose.model('ServiceRequest', serviceRequestSchema);
