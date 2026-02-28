import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import { upload } from "../middleware/upload.middleware.js";
import { sendFile, sendText } from "../controllers/message.controller.js";

const router = Router();
router.use(requireAuth);

router.post("/text", sendText);
router.post("/file", upload.single("file"), sendFile);

export default router;