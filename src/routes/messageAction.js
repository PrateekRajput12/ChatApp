import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import {
    deleteForEveryone,
    deleteForMe,
    editMessage,
    replyMessage,
    setPinned,
    toggleReaction,
} from "../controllers/messageAction.controller.js";

const router = Router();
router.use(requireAuth);

router.post("/reply", replyMessage);
router.post("/edit", editMessage);
router.post("/delete-everyone", deleteForEveryone);
router.post("/delete-me", deleteForMe);
router.post("/react", toggleReaction);
router.post("/pin", setPinned);

export default router;