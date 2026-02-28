import { z } from "zod";
import Chat from "../models/Chat.js";
import Message from "../models/Message.js";

const deliveredSchema = z.object({
    chatId: z.string().min(10),
    messageIds: z.array(z.string().min(10)).min(1),
});

const seenSchema = z.object({
    chatId: z.string().min(10),
    messageIds: z.array(z.string().min(10)).min(1),
});

export async function markDelivered(req, res, next) {
    try {
        const me = req.user._id.toString();
        const { chatId, messageIds } = deliveredSchema.parse(req.body);

        const chat = await Chat.findById(chatId);
        if (!chat) {
            res.status(404);
            throw new Error("Chat not found");
        }
        if (!chat.members.map(String).includes(me)) {
            res.status(403);
            throw new Error("Not allowed");
        }

        await Message.updateMany(
            { _id: { $in: messageIds }, chatId },
            { $addToSet: { deliveredTo: me } }
        );

        res.json({ success: true });
    } catch (err) {
        next(err);
    }
}

export async function markSeen(req, res, next) {
    try {
        const me = req.user._id.toString();
        const { chatId, messageIds } = seenSchema.parse(req.body);

        const chat = await Chat.findById(chatId);
        if (!chat) {
            res.status(404);
            throw new Error("Chat not found");
        }
        if (!chat.members.map(String).includes(me)) {
            res.status(403);
            throw new Error("Not allowed");
        }

        await Message.updateMany(
            { _id: { $in: messageIds }, chatId },
            { $addToSet: { seenBy: me, deliveredTo: me } } // seen implies delivered
        );

        res.json({ success: true });
    } catch (err) {
        next(err);
    }
}