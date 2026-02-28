import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import { markDelivered, markSeen } from "../controllers/receipt.controller.js";

const router = Router();
router.use(requireAuth);

router.post("/delivered", markDelivered);
router.post("/seen", markSeen);

export default router;