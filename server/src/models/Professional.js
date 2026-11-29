import mongoose from 'mongoose';

const professionalSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    categories: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Category', index: true }],
    bio: { type: String, trim: true, maxlength: 2000, default: '' },
    hourlyRate: { type: Number, min: 0, max: 100000, default: 0 },
    city: { type: String, trim: true, maxlength: 80, default: '', index: true },
    address: { type: String, trim: true, maxlength: 200, default: '' },
    location: {
      type: { type: String, enum: ['Point'], default: undefined },
      coordinates: { type: [Number], default: undefined },
    },
    gallery: { type: [String], default: [] },
    availability: { type: [String], default: [] },
    experienceYears: { type: Number, min: 0, max: 70, default: 0 },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    ratingAvg: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
    reviewCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

professionalSchema.index({ location: '2dsphere' }, { sparse: true });
professionalSchema.index({ city: 1, status: 1, ratingAvg: -1 });

export const Professional = mongoose.model('Professional', professionalSchema);
