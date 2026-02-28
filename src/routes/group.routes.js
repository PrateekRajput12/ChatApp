import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import {
    addMembers,
    leaveGroup,
    promoteAdmin,
    removeMember,
    renameGroup,
} from "../controllers/group.controller.js";

const router = Router();
router.use(requireAuth);

router.post("/add-members", addMembers);
router.post("/remove-member", removeMember);
router.post("/leave", leaveGroup);
router.post("/promote-admin", promoteAdmin);
router.post("/rename", renameGroup);

export default router;