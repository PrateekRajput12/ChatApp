import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import { searchAll, searchInChat } from "../controllers/search.controller.js";

const router = Router();
router.use(requireAuth);

// /api/search?q=hello
router.get("/", searchAll);

// /api/search/chat?chatId=...&q=...&type=all|text|file|image&cursor=...&limit=30
router.get("/chat", searchInChat);

export default router;