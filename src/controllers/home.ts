import { type Request, type Response, type NextFunction } from "express";

export const getHomeData = async (
    req: Request,
    res: Response,
    next: NextFunction,
) => {
    res.status(200).json({ status: 200, data: "Hello from home router" });
};
