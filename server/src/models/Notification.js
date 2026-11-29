import mongoose from 'mongoose';

export const NOTIFICATION_TYPES = [
  'newRequest',
  'requestAccepted',
  'requestDeclined',
  'quoteReceived',
  'quoteAccepted',
  'requestStarted',
  'requestCompleted',
  'requestCancelled',
  'newMessage',
  'reviewReceived',
  'proApproved',
  'proRejected',
];

const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    title: { type: String, required: true, maxlength: 200 },
    body: { type: String, required: true, maxlength: 2000 },
    relatedId: { type: String },
    read: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);

notificationSchema.index({ user: 1, createdAt: -1 });

export const Notification = mongoose.model('Notification', notificationSchema);
