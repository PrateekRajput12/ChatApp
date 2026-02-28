import { z } from "zod";
import Chat from "../models/Chat.js";
import ChatMember from "../models/ChatMember.js";

const markReadSchema = z.object({
    chatId: z.string().min(10),
});

export async function markChatRead(req, res, next) {
    try {
        const me = req.user._id.toString();
        const { chatId } = markReadSchema.parse(req.body);

        const chat = await Chat.findById(chatId).lean();
        if (!chat) {
            res.status(404);
            throw new Error("Chat not found");
        }
        if (!chat.members.map(String).includes(me)) {
            res.status(403);
            throw new Error("Not allowed");
        }

        await ChatMember.findOneAndUpdate(
            { chatId, userId: me },
            { unreadCount: 0, lastReadAt: new Date() },
            { upsert: true }
        );

        res.json({ success: true });
    } catch (err) {
        next(err);
    }
}