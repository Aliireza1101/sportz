import { Router } from "express";
import {
    createCommentary,
    listCommentary,
} from "../controllers/commentary.js";

// mergeParams: exposes the :id from "/matches/:id/commentary" (see server.ts)
const router = Router({ mergeParams: true });

router.get("/", listCommentary);
router.post("/", createCommentary);

export default router;
