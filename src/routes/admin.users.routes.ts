import { Router } from "express";
import { pool } from "../db";
import { auth, AuthedRequest } from "../middleware/auth";

export const adminUsersRouter = Router();

function adminOnly(req: AuthedRequest, res: any, next: any) {
  if (!req.user || req.user.role !== "ADMIN") {
    return res.status(403).json({ message: "Forbidden" });
  }
  next();
}

/**
 * GET /admin/users?role=&status=&q=&page=&size=
 * - role: ADMIN|SELLER|CLIENT|INFLUENCER
 * - status: ACTIVE|PENDING|REJECTED|SUSPENDED
 * - q: recherche (name/email)
 */
adminUsersRouter.get("/", auth, adminOnly, async (req: AuthedRequest, res) => {
  const role = (req.query.role ? String(req.query.role).toUpperCase() : "") as string;
  const status = (req.query.status ? String(req.query.status).toUpperCase() : "") as string;
  const q = (req.query.q ? String(req.query.q) : "").trim();

  const page = Math.max(1, Number(req.query.page || 1));
  const size = Math.min(100, Math.max(1, Number(req.query.size || 20)));
  const offset = (page - 1) * size;

  const where: string[] = ["1=1"];
  const params: any[] = [];

  if (role) {
    params.push(role);
    where.push(`u.role = $${params.length}`);
  }
  if (status) {
    params.push(status);
    where.push(`u.status = $${params.length}`);
  }
  if (q) {
    params.push(`%${q}%`);
    where.push(`(u.full_name ILIKE $${params.length} OR u.email ILIKE $${params.length})`);
  }

  const totalR = await pool.query(
    `SELECT COUNT(*)::int AS total FROM users u WHERE ${where.join(" AND ")}`,
    params
  );

  params.push(size);
  params.push(offset);

  const r = await pool.query(
    `
    SELECT u.id, u.full_name, u.email, u.role, u.status, u.created_at
    FROM users u
    WHERE ${where.join(" AND ")}
    ORDER BY u.created_at DESC
    LIMIT $${params.length - 1} OFFSET $${params.length}
    `,
    params
  );

  res.json({
    page,
    size,
    total: totalR.rows[0].total,
    items: r.rows,
  });
});

/**
 * DELETE /admin/users/:id
 * V1 simple : suppression physique (DELETE).
 * ⚠️ Recommandé prod : soft delete.
 */
adminUsersRouter.delete("/:id", auth, adminOnly, async (req: AuthedRequest, res) => {
  const id = req.params.id;

  if (req.user?.id === id) {
    return res.status(400).json({ message: "You cannot delete your own account" });
  }

  const r = await pool.query(`DELETE FROM users WHERE id=$1 RETURNING id`, [id]);
  if (r.rowCount === 0) return res.status(404).json({ message: "User not found" });

  res.json({ ok: true });
});