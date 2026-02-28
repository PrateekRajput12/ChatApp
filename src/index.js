import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import morgan from "morgan";
import compression from "compression";
import path from "path";
import { createServer } from "http";
import { Server } from "socket.io";

import { connectDB } from "./config/db.js";
import { setupSocket } from "./config/socket.js";

import authRoutes from "./routes/auth.routes.js";
import chatRoutes from "./routes/chat.routes.js";
import messageRoutes from "./routes/message.routes.js";
import { errorHandler, notFound } from "./middleware/error.middleware.js";
import receiptRoutes from "./routes/receipt.routes.js";
import userRoutes from "./routes/user.routes.js";

import groupRoutes from "./routes/group.routes.js";
import messageActionRoutes from "./routes/messageAction.js";
import unreadRoutes from "./routes/unread.routes.js";
import searchRoutes from "./routes/search.routes.js";
const app = express();
const httpServer = createServer(app);

// logs + gzip
app.use(morgan("dev"));
app.use(compression());

// security
app.use(helmet());
app.use(
    rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 300,
        standardHeaders: true,
        legacyHeaders: false,
    })
);

app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());

// ✅ CORS for cookies
const allowedOrigins = (process.env.CLIENT_ORIGIN || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

app.use(
    cors({
        origin: (origin, cb) => {
            // allow non-browser requests (like Postman)
            if (!origin) return cb(null, true);

            if (allowedOrigins.includes(origin)) return cb(null, true);
            return cb(new Error("Not allowed by CORS: " + origin));
        },
        credentials: true,
    })
);

// serve uploads
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

app.get("/api/health", (req, res) => {
    res.json({ success: true, message: "API OK" });
});

app.use("/api/auth", authRoutes);
app.use("/api/chats", chatRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/receipts", receiptRoutes);
app.use("/api/users", userRoutes);
app.use("/api/groups", groupRoutes);
app.use("/api/message-actions", messageActionRoutes);
app.use("/api/search", searchRoutes);
app.use("/api/unread", unreadRoutes);

app.use(notFound);
app.use(errorHandler);

// Socket.IO
const io = new Server(httpServer, {
    cors: {
        origin: (origin, cb) => {
            if (!origin) return cb(null, true);
            if (allowedOrigins.includes(origin)) return cb(null, true);
            return cb(new Error("Not allowed by CORS: " + origin));
        },
        credentials: true,
    },
});
setupSocket(io);

const PORT = process.env.PORT || 4000;

connectDB()
    .then(() => {
        httpServer.listen(PORT, () => console.log(`✅ Server running: http://localhost:${PORT}`));
    })
    .catch((err) => {
        console.error("❌ DB error:", err.message);
        process.exit(1);
    });