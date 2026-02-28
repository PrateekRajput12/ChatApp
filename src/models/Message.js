import mongoose from "mongoose";

const reactionSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        emoji: { type: String, required: true }, // e.g. "❤️"
    },
    { _id: false }
);

const messageSchema = new mongoose.Schema(
    {
        chatId: { type: mongoose.Schema.Types.ObjectId, ref: "Chat", required: true },
        senderId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },

        type: { type: String, enum: ["text", "image", "file"], default: "text" },
        text: { type: String, default: "" },

        fileUrl: { type: String, default: "" },
        fileName: { type: String, default: "" },

        // reply
        replyTo: { type: mongoose.Schema.Types.ObjectId, ref: "Message", default: null },

        // reactions + pin
        reactions: { type: [reactionSchema], default: [] },
        pinned: { type: Boolean, default: false },

        // edits + deletes
        editedAt: { type: Date, default: null },
        deletedAt: { type: Date, default: null },
        deletedFor: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }], // per-user delete

        // receipts
        deliveredTo: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
        seenBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    },
    { timestamps: true }
);

messageSchema.index({ chatId: 1, createdAt: -1 });

export default mongoose.model("Message", messageSchema);