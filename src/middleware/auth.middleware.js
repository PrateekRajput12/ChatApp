import jwt from "jsonwebtoken";
import User from "../models/User.js";

export async function requireAuth(req, res, next) {
    try {
        const token = req.cookies?.accessToken; if (!token) {
            res.status(401);
            throw new Error("No token");
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.id).select("-passwordHash");
        if (!user) {
            res.status(401);
            throw new Error("User not found");
        }

        req.user = user;
        next();
    } catch (err) {
        res.status(res.statusCode === 200 ? 401 : res.statusCode);
        next(err);
    }
}