import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { z } from "zod";
import crypto from "crypto";
import User from "../models/User.js";
import RefreshToken from "../models/RefreshToken.js";

const registerSchema = z.object({
    name: z.string().min(2),
    email: z.string().email(),
    password: z.string().min(6),
});

const loginSchema = z.object({
    email: z.string().email(),
    password: z.string().min(6),
});

// ===== Tokens =====
function makeAccessToken(userId) {
    return jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: "15m" });
}
function makeRefreshToken() {
    return crypto.randomBytes(48).toString("hex");
}
function sha256(input) {
    return crypto.createHash("sha256").update(input).digest("hex");
}

// ===== Cookie options =====
function accessCookieOptions() {
    const isProd = process.env.NODE_ENV === "production";
    return {
        httpOnly: true,
        secure: isProd,
        sameSite: isProd ? "none" : "lax",
        maxAge: 15 * 60 * 1000, // 15 min
        path: "/",
    };
}

function refreshCookieOptions() {
    const isProd = process.env.NODE_ENV === "production";
    return {
        httpOnly: true,
        secure: isProd,
        sameSite: isProd ? "none" : "lax",
        maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
        path: "/api/auth/refresh", // ✅ refresh cookie only sent to refresh endpoint
    };
}

async function issueTokens(res, userId) {
    const accessToken = makeAccessToken(userId);

    const refreshToken = makeRefreshToken();
    const refreshHash = sha256(refreshToken);

    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    await RefreshToken.create({
        userId,
        tokenHash: refreshHash,
        expiresAt,
    });

    res.cookie("accessToken", accessToken, accessCookieOptions());
    res.cookie("refreshToken", refreshToken, refreshCookieOptions());

    return { accessToken };
}

// ===== Controllers =====
export async function register(req, res, next) {
    try {
        const body = registerSchema.parse(req.body);

        const exists = await User.findOne({ email: body.email });
        if (exists) {
            res.status(409);
            throw new Error("Email already used");
        }

        const passwordHash = await bcrypt.hash(body.password, 10);
        const user = await User.create({
            name: body.name,
            email: body.email,
            passwordHash,
        });

        const { accessToken } = await issueTokens(res, user._id);

        res.json({
            success: true,
            token: accessToken, // optional (cookie is main)
            user: { id: user._id, name: user.name, email: user.email },
        });
    } catch (err) {
        next(err);
    }
}

export async function login(req, res, next) {
    try {
        const body = loginSchema.parse(req.body);

        const user = await User.findOne({ email: body.email });
        if (!user) {
            res.status(401);
            throw new Error("Invalid credentials");
        }

        const ok = await bcrypt.compare(body.password, user.passwordHash);
        if (!ok) {
            res.status(401);
            throw new Error("Invalid credentials");
        }

        const { accessToken } = await issueTokens(res, user._id);

        res.json({
            success: true,
            token: accessToken,
            user: { id: user._id, name: user.name, email: user.email },
        });
    } catch (err) {
        next(err);
    }
}

export async function refresh(req, res, next) {
    try {
        const rt = req.cookies?.refreshToken;
        if (!rt) {
            res.status(401);
            throw new Error("No refresh token");
        }

        const tokenHash = sha256(rt);
        const stored = await RefreshToken.findOne({ tokenHash }).lean();

        if (!stored) {
            res.status(401);
            throw new Error("Invalid refresh token");
        }
        if (stored.revokedAt) {
            res.status(401);
            throw new Error("Refresh token revoked");
        }
        if (new Date(stored.expiresAt).getTime() < Date.now()) {
            res.status(401);
            throw new Error("Refresh token expired");
        }

        // ✅ rotation: revoke old + create new
        const newRefresh = makeRefreshToken();
        const newHash = sha256(newRefresh);
        const newExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

        await RefreshToken.updateOne(
            { tokenHash },
            { revokedAt: new Date(), replacedByHash: newHash }
        );

        await RefreshToken.create({
            userId: stored.userId,
            tokenHash: newHash,
            expiresAt: newExpiresAt,
        });

        const accessToken = makeAccessToken(stored.userId);

        res.cookie("accessToken", accessToken, accessCookieOptions());
        res.cookie("refreshToken", newRefresh, refreshCookieOptions());

        res.json({ success: true });
    } catch (err) {
        next(err);
    }
}

export async function logout(req, res, next) {
    try {
        const rt = req.cookies?.refreshToken;
        if (rt) {
            const hash = sha256(rt);
            await RefreshToken.findOneAndUpdate(
                { tokenHash: hash, revokedAt: null },
                { revokedAt: new Date() }
            );
        }

        res.clearCookie("accessToken", { path: "/" });
        res.clearCookie("refreshToken", { path: "/api/auth/refresh" });

        res.json({ success: true, message: "Logged out" });
    } catch (err) {
        next(err);
    }
}

export async function me(req, res, next) {
    try {
        res.json({ success: true, user: req.user });
    } catch (err) {
        next(err);
    }
}