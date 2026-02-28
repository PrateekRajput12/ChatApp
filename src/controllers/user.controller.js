import User from "../models/User.js";

export async function getUserPresence(req, res, next) {
    try {
        const { userId } = req.params;
        const u = await User.findById(userId).select("isOnline lastSeen name").lean();
        if (!u) {
            res.status(404);
            throw new Error("User not found");
        }
        res.json({ success: true, user: u });
    } catch (err) {
        next(err);
    }
}