import { Router } from "express";
import { pool } from "../db";
import { auth, AuthedRequest } from "../middleware/auth";

export const adminSellerRequestsRouter = Router();

function adminOnly(req: AuthedRequest, res: any, next: any) {
  if (!req.user || req.user.role !== "ADMIN") return res.status(403).json({ message: "Forbidden" });
  next();
}

/**
 * GET /admin/seller-requests?status=PENDING|ACTIVE|REJECTED&q=&page=&size=
 * Par défaut: status=PENDING
 */
adminSellerRequestsRouter.get("/", auth, adminOnly, async (req, res) => {
  const status = String(req.query.status || "PENDING").toUpperCase();
  const q = String(req.query.q || "").trim();
  const page = Math.max(1, Number(req.query.page || 1));
  const size = Math.min(100, Math.max(1, Number(req.query.size || 20)));
  const offset = (page - 1) * size;

  const where: string[] = ["u.role='SELLER'"];
  const params: any[] = [];

  if (status) {
    params.push(status);
    where.push(`u.status = $${params.length}`);
  }
  if (q) {
    params.push(`%${q}%`);
    where.push(`(u.full_name ILIKE $${params.length} OR u.email ILIKE $${params.length} OR us.shop_name ILIKE $${params.length})`);
  }

  const totalR = await pool.query(
    `SELECT COUNT(*)::int AS total
     FROM users u
     JOIN users_seller us ON us.user_id = u.id
     WHERE ${where.join(" AND ")}`,
    params
  );

  params.push(size, offset);

  const r = await pool.query(
    `
    SELECT
      u.id as seller_id,
      u.full_name,
      u.email,
      u.status,
      u.created_at,

      us.shop_name,
      us.business_type,
      us.target_audience,
      us.market_level,
      us.commercial_register,

      c.name as category_name
    FROM users u
    JOIN users_seller us ON us.user_id = u.id
    LEFT JOIN categories c ON c.id = us.category_id
    WHERE ${where.join(" AND ")}
    ORDER BY u.created_at DESC
    LIMIT $${params.length - 1} OFFSET $${params.length}
    `,
    params
  );

  res.json({ page, size, total: totalR.rows[0].total, items: r.rows });
});

/**
 * POST /admin/seller-requests/:sellerId/decision
 * body: { decision: "APPROVE" | "REJECT", note?: string }
 */
adminSellerRequestsRouter.post("/:sellerId/decision", auth, adminOnly, async (req, res) => {
  const sellerId = req.params.sellerId;
  const decision = String(req.body?.decision || "").toUpperCase();
  const note = String(req.body?.note || "").trim();

  if (!["APPROVE", "REJECT"].includes(decision)) {
    return res.status(400).json({ message: "decision must be APPROVE or REJECT" });
  }

  // Option simple : status dans users
  const newStatus = decision === "APPROVE" ? "ACTIVE" : "REJECTED";

  const r = await pool.query(
    `
    UPDATE users
    SET status=$1, updated_at=now()
    WHERE id=$2 AND role='SELLER'
    RETURNING id
    `,
    [newStatus, sellerId]
  );

  if (r.rowCount === 0) return res.status(404).json({ message: "Seller not found" });

  // (Optionnel) log d'audit (si tu as une table activities)
  // await pool.query(`INSERT INTO admin_actions(...) VALUES (...)`, ...)

  res.json({ ok: true, sellerId, status: newStatus, note: note || null });
});