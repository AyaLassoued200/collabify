import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { authRouter } from "./routes/auth.routes";

import { adminSellersRouter } from "./routes/admin.sellers.routes";
import { adminUsersRouter } from "./routes/admin.users.routes";
import { adminOrdersRouter } from "./routes/admin.orders.routes";
import { adminDashboardRouter } from "./routes/admin.dashboard.routes";
import { adminCommissionsRouter } from "./routes/admin.commissions.routes";
import { adminSellerRequestsRouter } from "./routes/admin.seller.requests.routes";
import { adminComplaintsRouter } from "./routes/admin.complaints.routes";


dotenv.config();

const app = express();
app.use(express.json());

const origins = (process.env.CORS_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
app.use(cors({ origin: origins.length ? origins : true, credentials: true }));

app.get("/health", (_req, res) => res.json({ ok: true }));

app.use("/auth", authRouter);

app.use("/admin/sellers", adminSellersRouter);
app.use("/admin/users", adminUsersRouter);
app.use("/admin/orders", adminOrdersRouter);
app.use("/admin/dashboard", adminDashboardRouter);
app.use("/admin/commissions", adminCommissionsRouter);
app.use("/admin/seller-requests", adminSellerRequestsRouter);
app.use("/admin/complaints", adminComplaintsRouter);

const port = Number(process.env.PORT || 3001);
app.listen(port, () => console.log(`API running on http://localhost:${port}`));