import { z } from "zod";
import Chat from "../models/Chat.js";
import Message from "../models/Message.js";
import ChatMember from "../models/ChatMember.js";
const createDmSchema = z.object({
    userId: z.string().min(10),
});

const createGroupSchema = z.object({
    name: z.string().min(2),
    memberIds: z.array(z.string().min(10)).min(1),
});

export async function createOrGetDM(req, res, next) {
    try {
        const { userId } = createDmSchema.parse(req.body);
        const me = req.user._id.toString();

        if (me === userId) {
            res.status(400);
            throw new Error("Cannot create DM with yourself");
        }

        // find existing DM
        let chat = await Chat.findOne({
            type: "dm",
            members: { $all: [me, userId] },
            $expr: { $eq: [{ $size: "$members" }, 2] },
        });

        if (!chat) {
            chat = await Chat.create({ type: "dm", members: [me, userId] });
        }
        if (!chat) {
            chat = await Chat.create({ type: "dm", members: [me, userId] });

            await ChatMember.insertMany([
                { chatId: chat._id, userId: me },
                { chatId: chat._id, userId: userId },
            ]);
        }
        res.json({ success: true, chat });
    } catch (err) {
        next(err);
    }
}

export async function createGroup(req, res, next) {
    try {
        const { name, memberIds } = createGroupSchema.parse(req.body);
        const me = req.user._id.toString();

        const uniqueMembers = Array.from(new Set([me, ...memberIds]));

        const chat = await Chat.create({
            type: "group",
            name,
            members: uniqueMembers,
            admins: [me],
        });

        await ChatMember.insertMany(uniqueMembers.map((id) => ({ chatId: chat._id, userId: id })));
        res.json({ success: true, chat });
    } catch (err) {
        next(err);
    }
}

export async function myChats(req, res, next) {
    try {
        const me = req.user._id;

        const chats = await Chat.find({ members: me })
            .populate("lastMessage")
            .sort({ updatedAt: -1 })
            .lean();

        const members = await ChatMember.find({ userId: me }).select("chatId unreadCount").lean();
        const map = new Map(members.map((m) => [String(m.chatId), m.unreadCount]));

        const enriched = chats.map((c) => ({
            ...c,
            unreadCount: map.get(String(c._id)) || 0,
        }));

        res.json({ success: true, chats: enriched });
    } catch (err) {
        next(err);
    }
}

export async function getChatMessages(req, res, next) {
    try {
        const me = req.user._id.toString();
        const { chatId } = req.params;

        const chat = await Chat.findById(chatId);
        if (!chat) {
            res.status(404);
            throw new Error("Chat not found");
        }
        if (!chat.members.map(String).includes(me)) {
            res.status(403);
            throw new Error("Not allowed");
        }

        const limit = Math.min(parseInt(req.query.limit || "30", 10), 100);
        const cursor = req.query.cursor; // messageId

        const filter = { chatId };
        if (cursor) filter._id = { $lt: cursor };

        const messages = await Message.find({
            ...filter,
            deletedFor: { $ne: me }, // ✅ don't return messages deleted for this user
        })
            .sort({ _id: -1 })
            .limit(limit)
            .lean();
        const nextCursor = messages.length ? messages[messages.length - 1]._id : null;

        res.json({ success: true, messages: messages.reverse(), nextCursor });
    } catch (err) {
        next(err);
    }
}