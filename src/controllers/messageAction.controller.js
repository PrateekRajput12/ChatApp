import { z } from "zod";
import Chat from "../models/Chat.js";
import Message from "../models/Message.js";

async function ensureMember(chatId, userId) {
    const chat = await Chat.findById(chatId);
    if (!chat) throw new Error("Chat not found");
    if (!chat.members.map(String).includes(String(userId))) throw new Error("Not allowed");
    return chat;
}

// reply (create message with replyTo)
const replySchema = z.object({
    chatId: z.string().min(10),
    text: z.string().min(1),
    replyTo: z.string().min(10),
});

export async function replyMessage(req, res, next) {
    try {
        const me = req.user._id.toString();
        const { chatId, text, replyTo } = replySchema.parse(req.body);

        const chat = await ensureMember(chatId, me);

        const parent = await Message.findById(replyTo);
        if (!parent || String(parent.chatId) !== String(chatId)) {
            res.status(400);
            throw new Error("Invalid replyTo");
        }

        const msg = await Message.create({
            chatId,
            senderId: me,
            type: "text",
            text,
            replyTo,
        });

        chat.lastMessage = msg._id;
        await chat.save();

        res.json({ success: true, message: msg });
    } catch (err) {
        next(err);
    }
}

// edit (only sender)
const editSchema = z.object({
    chatId: z.string().min(10),
    messageId: z.string().min(10),
    text: z.string().min(1),
});

export async function editMessage(req, res, next) {
    try {
        const me = req.user._id.toString();
        const { chatId, messageId, text } = editSchema.parse(req.body);

        await ensureMember(chatId, me);

        const msg = await Message.findById(messageId);
        if (!msg || String(msg.chatId) !== String(chatId)) {
            res.status(404);
            throw new Error("Message not found");
        }
        if (String(msg.senderId) !== String(me)) {
            res.status(403);
            throw new Error("Only sender can edit");
        }
        if (msg.deletedAt) {
            res.status(400);
            throw new Error("Cannot edit deleted message");
        }

        msg.text = text;
        msg.editedAt = new Date();
        await msg.save();

        res.json({ success: true, message: msg });
    } catch (err) {
        next(err);
    }
}

// delete for everyone (soft delete) only sender
const deleteEveryoneSchema = z.object({
    chatId: z.string().min(10),
    messageId: z.string().min(10),
});

export async function deleteForEveryone(req, res, next) {
    try {
        const me = req.user._id.toString();
        const { chatId, messageId } = deleteEveryoneSchema.parse(req.body);

        await ensureMember(chatId, me);

        const msg = await Message.findById(messageId);
        if (!msg || String(msg.chatId) !== String(chatId)) {
            res.status(404);
            throw new Error("Message not found");
        }
        if (String(msg.senderId) !== String(me)) {
            res.status(403);
            throw new Error("Only sender can delete for everyone");
        }

        msg.deletedAt = new Date();
        msg.text = "";
        msg.fileUrl = "";
        msg.fileName = "";
        await msg.save();

        res.json({ success: true, message: msg });
    } catch (err) {
        next(err);
    }
}

// delete for me (per-user hide)
const deleteMeSchema = z.object({
    chatId: z.string().min(10),
    messageId: z.string().min(10),
});

export async function deleteForMe(req, res, next) {
    try {
        const me = req.user._id.toString();
        const { chatId, messageId } = deleteMeSchema.parse(req.body);

        await ensureMember(chatId, me);

        const msg = await Message.findById(messageId);
        if (!msg || String(msg.chatId) !== String(chatId)) {
            res.status(404);
            throw new Error("Message not found");
        }

        msg.deletedFor = Array.from(new Set([...(msg.deletedFor || []).map(String), me]));
        await msg.save();

        res.json({ success: true });
    } catch (err) {
        next(err);
    }
}

// reactions (toggle by emoji)
const reactSchema = z.object({
    chatId: z.string().min(10),
    messageId: z.string().min(10),
    emoji: z.string().min(1).max(10),
});

export async function toggleReaction(req, res, next) {
    try {
        const me = req.user._id.toString();
        const { chatId, messageId, emoji } = reactSchema.parse(req.body);

        await ensureMember(chatId, me);

        const msg = await Message.findById(messageId);
        if (!msg || String(msg.chatId) !== String(chatId)) {
            res.status(404);
            throw new Error("Message not found");
        }
        if (msg.deletedAt) {
            res.status(400);
            throw new Error("Cannot react to deleted message");
        }

        const exists = (msg.reactions || []).find(
            (r) => String(r.userId) === String(me) && r.emoji === emoji
        );

        if (exists) {
            msg.reactions = (msg.reactions || []).filter(
                (r) => !(String(r.userId) === String(me) && r.emoji === emoji)
            );
        } else {
            msg.reactions.push({ userId: me, emoji });
        }

        await msg.save();
        res.json({ success: true, message: msg });
    } catch (err) {
        next(err);
    }
}

// pin/unpin (group admin OR any member for DM)
const pinSchema = z.object({
    chatId: z.string().min(10),
    messageId: z.string().min(10),
    pinned: z.boolean(),
});

export async function setPinned(req, res, next) {
    try {
        const me = req.user._id.toString();
        const { chatId, messageId, pinned } = pinSchema.parse(req.body);

        const chat = await ensureMember(chatId, me);

        // if group, only admin can pin
        if (chat.type === "group") {
            const isAdmin = (chat.admins || []).map(String).includes(String(me));
            if (!isAdmin) {
                res.status(403);
                throw new Error("Only admins can pin in groups");
            }
        }

        const msg = await Message.findById(messageId);
        if (!msg || String(msg.chatId) !== String(chatId)) {
            res.status(404);
            throw new Error("Message not found");
        }

        msg.pinned = pinned;
        await msg.save();

        res.json({ success: true, message: msg });
    } catch (err) {
        next(err);
    }
}