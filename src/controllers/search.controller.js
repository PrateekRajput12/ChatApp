import { z } from "zod";
import Chat from "../models/Chat.js";
import Message from "../models/Message.js";
import User from "../models/User.js";

const searchSchema = z.object({
    q: z.string().min(1),
    limit: z.coerce.number().min(1).max(50).default(20),
});

export async function searchAll(req, res, next) {
    try {
        const me = req.user._id.toString();
        const { q, limit } = searchSchema.parse(req.query);

        // 1) find my chats
        const myChats = await Chat.find({ members: me }).select("_id type name members").lean();
        const chatIds = myChats.map((c) => c._id);

        // 2) search messages inside my chats
        const messages = await Message.find({
            chatId: { $in: chatIds },
            deletedAt: null,
            deletedFor: { $ne: me },          // hide “deleted for me”
            text: { $regex: q, $options: "i" } // text search
        })
            .sort({ createdAt: -1 })
            .limit(limit)
            .lean();

        // 3) search chats by group name OR member names (simple)
        // group name match
        const groupChats = myChats
            .filter((c) => c.type === "group" && (c.name || "").toLowerCase().includes(q.toLowerCase()))
            .slice(0, limit);

        // member name match (only for DMs)
        const dmMemberIds = Array.from(
            new Set(
                myChats
                    .filter((c) => c.type === "dm")
                    .flatMap((c) => c.members.map(String))
                    .filter((id) => id !== me)
            )
        );

        const matchedUsers = await User.find({
            _id: { $in: dmMemberIds },
            name: { $regex: q, $options: "i" },
        })
            .select("_id name email isOnline lastSeen")
            .limit(limit)
            .lean();

        // build dm chats list from matched users
        const dmChatsFromUsers = [];
        const userIdSet = new Set(matchedUsers.map((u) => String(u._id)));

        for (const c of myChats) {
            if (c.type !== "dm") continue;
            const other = c.members.map(String).find((id) => id !== me);
            if (other && userIdSet.has(other)) dmChatsFromUsers.push(c);
        }

        res.json({
            success: true,
            chats: {
                groups: groupChats,
                dms: dmChatsFromUsers,
                matchedUsers,
            },
            messages,
        });
    } catch (err) {
        next(err);
    }
}

const chatSearchSchema = z.object({
    chatId: z.string().min(10),
    q: z.string().min(1),
    type: z.enum(["all", "text", "file", "image"]).default("all"),
    limit: z.coerce.number().min(1).max(100).default(30),
    cursor: z.string().optional(), // messageId
});

export async function searchInChat(req, res, next) {
    try {
        const me = req.user._id.toString();
        const { chatId, q, type, limit, cursor } = chatSearchSchema.parse(req.query);

        const chat = await Chat.findById(chatId).lean();
        if (!chat) {
            res.status(404);
            throw new Error("Chat not found");
        }
        if (!chat.members.map(String).includes(me)) {
            res.status(403);
            throw new Error("Not allowed");
        }

        const filter = {
            chatId,
            deletedAt: null,
            deletedFor: { $ne: me },
        };

        if (cursor) filter._id = { $lt: cursor };

        // match by message type
        if (type !== "all") filter.type = type;

        // query text OR filename (for files)
        filter.$or = [
            { text: { $regex: q, $options: "i" } },
            { fileName: { $regex: q, $options: "i" } },
        ];

        const messages = await Message.find(filter).sort({ _id: -1 }).limit(limit).lean();
        const nextCursor = messages.length ? messages[messages.length - 1]._id : null;

        res.json({ success: true, messages: messages.reverse(), nextCursor });
    } catch (err) {
        next(err);
    }
}