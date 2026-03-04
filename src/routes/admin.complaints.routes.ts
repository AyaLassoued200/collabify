import { Router } from "express";
import { pool } from "../db";
import { auth, AuthedRequest } from "../middleware/auth";

export const adminComplaintsRouter = Router();

function adminOnly(req: AuthedRequest, res: any, next: any) {
  if (!req.user || req.user.role !== "ADMIN") return res.status(403).json({ message: "Forbidden" });
  next();
}

/**
 * GET /admin/complaints?status=&role=&userId=&q=&page=&size=
 */
adminComplaintsRouter.get("/", auth, adminOnly, async (req, res) => {
  const status = (req.query.status ? String(req.query.status).toUpperCase() : "").trim();
  const role = (req.query.role ? String(req.query.role).toUpperCase() : "").trim();
  const userId = (req.query.userId ? String(req.query.userId) : "").trim();
  const q = (req.query.q ? String(req.query.q) : "").trim();

  const page = Math.max(1, Number(req.query.page || 1));
  const size = Math.min(50, Math.max(1, Number(req.query.size || 10)));
  const offset = (page - 1) * size;

  const where: string[] = ["1=1"];
  const params: any[] = [];

  if (status) {
    params.push(status);
    where.push(`c.status = $${params.length}`);
  }

  if (role) {
    params.push(role);
    where.push(`u.role = $${params.length}`);
  }

  if (userId) {
    params.push(userId);
    where.push(`c.created_by_user_id = $${params.length}`);
  }

  if (q) {
    params.push(`%${q}%`);
    const p = `$${params.length}`;
    where.push(`(
      u.full_name ILIKE ${p}
      OR u.email ILIKE ${p}
      OR c.subject ILIKE ${p}
      OR c.message ILIKE ${p}
    )`);
  }

  // total
  const totalR = await pool.query(
    `
    SELECT COUNT(*)::int AS total
    FROM complaints c
    JOIN users u ON u.id = c.created_by_user_id
    WHERE ${where.join(" AND ")}
    `,
    params
  );

  // list
  params.push(size);
  const limitParam = `$${params.length}`;
  params.push(offset);
  const offsetParam = `$${params.length}`;

  const r = await pool.query(
    `
    SELECT
      c.id,
      c.created_by_user_id AS user_id,
      c.subject,
      c.message,
      c.status,
      c.created_at,
      c.updated_at,

      u.full_name,
      u.email,
      u.role,

      CASE
        WHEN u.role = 'CLIENT' THEN uc.avatar_url
        WHEN u.role = 'INFLUENCER' THEN ui.url_photo_profil
        ELSE NULL
      END AS avatar_url,

      us.shop_name,
      us.logo_url AS shop_logo_url

    FROM complaints c
    JOIN users u ON u.id = c.created_by_user_id
    LEFT JOIN users_client uc ON uc.user_id = u.id
    LEFT JOIN users_influencer ui ON ui.user_id = u.id
    LEFT JOIN users_seller us ON us.user_id = u.id

    WHERE ${where.join(" AND ")}
    ORDER BY c.created_at DESC
    LIMIT ${limitParam} OFFSET ${offsetParam}
    `,
    params
  );

  res.json({
    page,
    size,
    total: totalR.rows[0]?.total ?? 0,
    items: r.rows,
  });
});

/**
 * PATCH /admin/complaints/:id/received
 */
adminComplaintsRouter.patch("/:id/received", auth, adminOnly, async (req, res) => {
  const id = req.params.id;

  const r = await pool.query(
    `
    UPDATE complaints
    SET status = 'RECEIVED', updated_at = now()
    WHERE id = $1
    RETURNING id, status, updated_at
    `,
    [id]
  );

  if (r.rowCount === 0) return res.status(404).json({ message: "Complaint not found" });

  res.json({ ok: true, complaint: r.rows[0] });
});