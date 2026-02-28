import rateLimit from "express-rate-limit";

export const generalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 500,
    standardHeaders: true,
    legacyHeaders: false,
});

export const authLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 30, // login/register attempts
    standardHeaders: true,
    legacyHeaders: false,
});