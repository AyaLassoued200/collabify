import { NextFunction, Request, Response } from "express";
import { verifyAccess } from "../utils/jwt";

export interface AuthedRequest extends Request {
  user?: { id: string; role: string };
}

export function auth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return res.status(401).json({ message: "Unauthorized" });

  const token = header.slice("Bearer ".length);
  try {
    const decoded = verifyAccess(token);
    const userId = decoded.sub || decoded.subject; // au cas où
    req.user = { id: String(userId), role: String((decoded as any).role) };
    next();
  } catch {
    return res.status(401).json({ message: "Invalid token" });
  }
}