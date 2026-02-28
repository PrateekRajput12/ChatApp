import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import { createGroup, createOrGetDM, getChatMessages, myChats } from "../controllers/chat.controller.js";

const router = Router();

router.use(requireAuth);

router.get("/", myChats);
router.post("/dm", createOrGetDM);
router.post("/group", createGroup);
router.get("/:chatId/messages", getChatMessages);

export default router;