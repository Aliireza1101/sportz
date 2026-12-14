import { Router } from "express";
import { createMatch, listMatches } from "../controllers/matches.js";

const router = Router();
router.get("/", listMatches);
router.post("/", createMatch);

export default router;
