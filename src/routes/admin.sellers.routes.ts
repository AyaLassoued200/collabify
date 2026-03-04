import { Router } from "express";
import { pool } from "../db";
import { auth, AuthedRequest } from "../middleware/auth";

export const adminSellersRouter = Router();

/** Petit middleware : admin only */
function adminOnly(req: AuthedRequest, res: any, next: any) {
  if (!req.user || req.user.role !== "ADMIN") {
    return res.status(403).json({ message: "Forbidden" });
  }
  next();
}

/**
 * GET /admin/sellers/requests?status=PENDING
 * Liste des vendeurs à valider (PENDING par défaut)
 */
adminSellersRouter.get("/requests", auth, adminOnly, async (req, res) => {
  const status = String(req.query.status || "PENDING").toUpperCase();

  const r = await pool.query(
    `
    SELECT
      u.id,
      u.full_name,
      u.email,
      u.status,
      u.created_at,
      s.shop_name,
      s.business_type,
      s.target_audience,
      s.market_level,
      s.commercial_register,
      c.name AS category_name
    FROM users u
    JOIN users_seller s ON s.user_id = u.id
    LEFT JOIN categories c ON c.id = s.category_id
    WHERE u.role = 'SELLER'
      AND u.status = $1
    ORDER BY u.created_at DESC
    `,
    [status]
  );

  res.json(r.rows);
});

/**
 * PATCH /admin/sellers/:id/approve
 */
adminSellersRouter.patch("/:id/approve", auth, adminOnly, async (req, res) => {
  const id = req.params.id;

  const r = await pool.query(
    `
    UPDATE users
    SET status='ACTIVE', updated_at=now()
    WHERE id=$1 AND role='SELLER'
    RETURNING id, status
    `,
    [id]
  );

  if (r.rowCount === 0) return res.status(404).json({ message: "Seller not found" });
  res.json({ ok: true, seller: r.rows[0] });
});

/**
 * PATCH /admin/sellers/:id/reject
 * body: { reason?: string }
 */
adminSellersRouter.patch("/:id/reject", auth, adminOnly, async (req, res) => {
  const id = req.params.id;
  const reason = (req.body?.reason ?? "").toString();

  // on garde la raison dans users_seller.note (si tu as) sinon ignore
  await pool.query(
    `UPDATE users SET status='REJECTED', updated_at=now() WHERE id=$1 AND role='SELLER'`,
    [id]
  );

  // optionnel : stocker la raison si tu as une colonne
  // await pool.query(`UPDATE users_seller SET rejection_reason=$1 WHERE user_id=$2`, [reason, id]);

  res.json({ ok: true, reason });
});