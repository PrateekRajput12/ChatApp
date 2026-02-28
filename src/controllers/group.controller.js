import { z } from "zod";
import Chat from "../models/Chat.js";

const addMembersSchema = z.object({
    chatId: z.string().min(10),
    memberIds: z.array(z.string().min(10)).min(1),
});

const removeMemberSchema = z.object({
    chatId: z.string().min(10),
    memberId: z.string().min(10),
});

const promoteAdminSchema = z.object({
    chatId: z.string().min(10),
    memberId: z.string().min(10),
});

const renameSchema = z.object({
    chatId: z.string().min(10),
    name: z.string().min(2),
});

async function getGroupOrThrow(chatId) {
    const chat = await Chat.findById(chatId);
    if (!chat) throw new Error("Chat not found");
    if (chat.type !== "group") throw new Error("Not a group");
    return chat;
}

function isAdmin(chat, userId) {
    return (chat.admins || []).map(String).includes(String(userId));
}

function isMember(chat, userId) {
    return (chat.members || []).map(String).includes(String(userId));
}

export async function addMembers(req, res, next) {
    try {
        const me = req.user._id;
        const { chatId, memberIds } = addMembersSchema.parse(req.body);

        const chat = await getGroupOrThrow(chatId);

        if (!isMember(chat, me)) {
            res.status(403);
            throw new Error("Not allowed");
        }
        if (!isAdmin(chat, me)) {
            res.status(403);
            throw new Error("Only admins can add members");
        }

        const unique = Array.from(new Set(memberIds.map(String)));
        unique.forEach((id) => {
            if (!isMember(chat, id)) chat.members.push(id);
        });

        await chat.save();
        res.json({ success: true, chat });
    } catch (err) {
        next(err);
    }
}

export async function removeMember(req, res, next) {
    try {
        const me = req.user._id;
        const { chatId, memberId } = removeMemberSchema.parse(req.body);

        const chat = await getGroupOrThrow(chatId);

        if (!isMember(chat, me)) {
            res.status(403);
            throw new Error("Not allowed");
        }
        if (!isAdmin(chat, me)) {
            res.status(403);
            throw new Error("Only admins can remove members");
        }

        chat.members = chat.members.filter((m) => String(m) !== String(memberId));
        chat.admins = (chat.admins || []).filter((a) => String(a) !== String(memberId));

        // if no admins left, make requester admin (if still member)
        if ((chat.admins || []).length === 0 && isMember(chat, me)) {
            chat.admins = [me];
        }

        await chat.save();
        res.json({ success: true, chat });
    } catch (err) {
        next(err);
    }
}

export async function leaveGroup(req, res, next) {
    try {
        const me = req.user._id;
        const { chatId } = z.object({ chatId: z.string().min(10) }).parse(req.body);

        const chat = await getGroupOrThrow(chatId);

        if (!isMember(chat, me)) {
            res.status(400);
            throw new Error("You are not a member");
        }

        chat.members = chat.members.filter((m) => String(m) !== String(me));
        chat.admins = (chat.admins || []).filter((a) => String(a) !== String(me));

        // if admins empty, promote first member
        if ((chat.admins || []).length === 0 && chat.members.length > 0) {
            chat.admins = [chat.members[0]];
        }

        await chat.save();
        res.json({ success: true, chat });
    } catch (err) {
        next(err);
    }
}

export async function promoteAdmin(req, res, next) {
    try {
        const me = req.user._id;
        const { chatId, memberId } = promoteAdminSchema.parse(req.body);

        const chat = await getGroupOrThrow(chatId);

        if (!isMember(chat, me)) {
            res.status(403);
            throw new Error("Not allowed");
        }
        if (!isAdmin(chat, me)) {
            res.status(403);
            throw new Error("Only admins can promote");
        }
        if (!isMember(chat, memberId)) {
            res.status(400);
            throw new Error("Target not a member");
        }

        chat.admins = Array.from(new Set([...(chat.admins || []).map(String), String(memberId)]));
        await chat.save();

        res.json({ success: true, chat });
    } catch (err) {
        next(err);
    }
}

export async function renameGroup(req, res, next) {
    try {
        const me = req.user._id;
        const { chatId, name } = renameSchema.parse(req.body);

        const chat = await getGroupOrThrow(chatId);

        if (!isMember(chat, me)) {
            res.status(403);
            throw new Error("Not allowed");
        }
        if (!isAdmin(chat, me)) {
            res.status(403);
            throw new Error("Only admins can rename");
        }

        chat.name = name;
        await chat.save();

        res.json({ success: true, chat });
    } catch (err) {
        next(err);
    }
}