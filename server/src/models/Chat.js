import mongoose from 'mongoose';

const chatSchema = new mongoose.Schema(
  {
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    professional: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    lastMessage: { type: String, default: '' },
    lastMessageAt: { type: Date },
    unread: { type: Map, of: Number, default: {} },
  },
  { timestamps: true },
);

chatSchema.index({ client: 1, professional: 1 }, { unique: true });

export const Chat = mongoose.model('Chat', chatSchema);
