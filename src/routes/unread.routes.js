import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import { markChatRead } from "../controllers/unread.controller.js";

const router = Router();
router.use(requireAuth);

router.post("/read", markChatRead);

export default router;