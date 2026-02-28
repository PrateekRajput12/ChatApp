import mongoose from "mongoose";

const chatMemberSchema = new mongoose.Schema(
  {
    chatId: { type: mongoose.Schema.Types.ObjectId, ref: "Chat", required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },

    unreadCount: { type: Number, default: 0 },
    lastReadAt: { type: Date, default: null },
  },
  { timestamps: true }
);

chatMemberSchema.index({ chatId: 1, userId: 1 }, { unique: true });
chatMemberSchema.index({ userId: 1 });

export default mongoose.model("ChatMember", chatMemberSchema);