import jwt from "jsonwebtoken";
import cookie from "cookie";
import Chat from "../models/Chat.js";
import Message from "../models/Message.js";
import User from "../models/User.js";
import ChatMember from "../models/ChatMember.js";
export function setupSocket(io) {
    io.use((socket, next) => {
        try {
            const rawCookie = socket.handshake.headers.cookie || "";
            const parsed = cookie.parse(rawCookie);
            const token = parsed.accessToken;
            if (!token) return next(new Error("No token"));

            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            socket.userId = decoded.id;
            next();
        } catch (e) {
            next(new Error("Unauthorized"));
        }
    });

    io.on("connection", async (socket) => {
        // ✅ mark online
        await User.findByIdAndUpdate(socket.userId, { isOnline: true, lastSeen: null });

        // join personal room + chat rooms
        socket.join(`user:${socket.userId}`);

        const chats = await Chat.find({ members: socket.userId }).select("_id members").lean();
        chats.forEach((c) => socket.join(c._id.toString()));

        // notify others (simple broadcast to all chat rooms user is in)
        chats.forEach((c) => {
            socket.to(c._id.toString()).emit("presence", {
                userId: socket.userId,
                isOnline: true,
                lastSeen: null,
            });
        });

        // typing
        socket.on("typing", ({ chatId, isTyping }) => {
            socket.to(chatId).emit("typing", { chatId, userId: socket.userId, isTyping: !!isTyping });
        });

        // send message (text)
        socket.on("send_message", async ({ chatId, text }) => {
            try {
                if (!chatId || !text) return;

                const chat = await Chat.findById(chatId);
                if (!chat) return;
                if (!chat.members.map(String).includes(String(socket.userId))) return;

                const msg = await Message.create({
                    chatId,
                    senderId: socket.userId,
                    type: "text",
                    text,
                });

                chat.lastMessage = msg._id;
                await chat.save();
                await ChatMember.updateMany(
                    { chatId, userId: { $ne: socket.userId } },
                    { $inc: { unreadCount: 1 } }
                );
                io.to(chatId).emit("new_message", { chatId, message: msg });
            } catch (e) {
                // ignore
            }
        });

        // ✅ delivered receipts (client sends messageIds)
        socket.on("delivered", async ({ chatId, messageIds }) => {
            try {
                if (!chatId || !Array.isArray(messageIds) || !messageIds.length) return;

                const chat = await Chat.findById(chatId);
                if (!chat) return;
                if (!chat.members.map(String).includes(String(socket.userId))) return;

                await Message.updateMany(
                    { _id: { $in: messageIds }, chatId },
                    { $addToSet: { deliveredTo: socket.userId } }
                );

                socket.to(chatId).emit("delivered", {
                    chatId,
                    userId: socket.userId,
                    messageIds,
                });
            } catch (e) { }
        });

        // ✅ seen receipts
        socket.on("seen", async ({ chatId, messageIds }) => {
            try {
                if (!chatId || !Array.isArray(messageIds) || !messageIds.length) return;

                const chat = await Chat.findById(chatId);
                if (!chat) return;
                if (!chat.members.map(String).includes(String(socket.userId))) return;

                await Message.updateMany(
                    { _id: { $in: messageIds }, chatId },
                    { $addToSet: { seenBy: socket.userId, deliveredTo: socket.userId } }
                );

                socket.to(chatId).emit("seen", {
                    chatId,
                    userId: socket.userId,
                    messageIds,
                });
            } catch (e) { }
        });

        // ✅ disconnect => offline + last seen
        socket.on("disconnect", async () => {
            const lastSeen = new Date();
            await User.findByIdAndUpdate(socket.userId, { isOnline: false, lastSeen });

            const userChats = await Chat.find({ members: socket.userId }).select("_id").lean();
            userChats.forEach((c) => {
                socket.to(c._id.toString()).emit("presence", {
                    userId: socket.userId,
                    isOnline: false,
                    lastSeen,
                });
            });
        });
    });
}