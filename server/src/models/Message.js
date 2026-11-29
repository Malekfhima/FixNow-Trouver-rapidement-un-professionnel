import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema(
  {
    chat: { type: mongoose.Schema.Types.ObjectId, ref: 'Chat', required: true, index: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, trim: true, maxlength: 2000, default: '' },
    imageUrl: { type: String, trim: true },
    readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true },
);

messageSchema.index({ chat: 1, createdAt: -1 });

messageSchema.path('text').validate(function validateText(value) {
  return Boolean(value?.trim()) || Boolean(this.imageUrl);
}, 'Un message doit contenir du texte ou une image.');

export const Message = mongoose.model('Message', messageSchema);
