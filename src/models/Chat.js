import mongoose from "mongoose";

const chatSchema = new mongoose.Schema(
    {
        type: { type: String, enum: ["dm", "group"], required: true },
        members: [{ type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }],
        admins: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }], // for groups
        name: { type: String, default: "" }, // group name
        lastMessage: { type: mongoose.Schema.Types.ObjectId, ref: "Message", default: null },
    },
    { timestamps: true }
);

chatSchema.index({ members: 1 });

export default mongoose.model("Chat", chatSchema);