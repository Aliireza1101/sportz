import { Router } from "express";
import { getHomeData } from "../controllers/home.js";

const router = Router();

router.get("/", getHomeData);

export default router;
