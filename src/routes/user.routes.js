import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import { getUserPresence } from "../controllers/user.controller.js";

const router = Router();
router.use(requireAuth);

router.get("/:userId/presence", getUserPresence);

export default router;