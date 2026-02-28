import { z } from "zod";
import Chat from "../models/Chat.js";
import Message from "../models/Message.js";
import ChatMember from "../models/ChatMember.js";
const sendTextSchema = z.object({
    chatId: z.string().min(10),
    text: z.string().min(1),
});

export async function sendText(req, res, next) {
    try {
        const me = req.user._id.toString();
        const { chatId, text } = sendTextSchema.parse(req.body);

        const chat = await Chat.findById(chatId);
        if (!chat) {
            res.status(404);
            throw new Error("Chat not found");
        }
        if (!chat.members.map(String).includes(me)) {
            res.status(403);
            throw new Error("Not allowed");
        }

        const msg = await Message.create({
            chatId,
            senderId: me,
            type: "text",
            text,
        });


        chat.lastMessage = msg._id;
        await chat.save();
        // increment unread for everyone except sender
        await ChatMember.updateMany(
            { chatId, userId: { $ne: me } },
            { $inc: { unreadCount: 1 } }
        );
        res.json({ success: true, message: msg });
    } catch (err) {
        next(err);
    }
}

export async function sendFile(req, res, next) {
    try {
        const me = req.user._id.toString();
        const { chatId } = req.body;

        if (!chatId) {
            res.status(400);
            throw new Error("chatId required");
        }
        if (!req.file) {
            res.status(400);
            throw new Error("file required");
        }

        const chat = await Chat.findById(chatId);
        if (!chat) {
            res.status(404);
            throw new Error("Chat not found");
        }
        if (!chat.members.map(String).includes(me)) {
            res.status(403);
            throw new Error("Not allowed");
        }

        const fileUrl = `/uploads/${req.file.filename}`;

        const msg = await Message.create({
            chatId,
            senderId: me,
            type: "file",
            text: "",
            fileUrl,
            fileName: req.file.originalname,
        });

        chat.lastMessage = msg._id;
        await chat.save();
        await ChatMember.updateMany(
            { chatId, userId: { $ne: me } },
            { $inc: { unreadCount: 1 } }
        );
        res.json({ success: true, message: msg });
    } catch (err) {
        next(err);
    }
}