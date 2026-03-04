import { Router } from "express";
import bcrypt from "bcryptjs";
import { pool } from "../db";
import { auth, AuthedRequest } from "../middleware/auth";

export const adminRouter = Router();

// middleware simple : admin only
adminRouter.use(auth, (req: AuthedRequest, res, next) => {
  if (req.user?.role !== "ADMIN") return res.status(403).json({ message: "Forbidden" });
  next();
});

// Create Admin
adminRouter.post("/admins", async (req, res) => {
  const { fullName, email, password } = req.body as {
    fullName: string;
    email: string;
    password: string;
  };

  if (!fullName || !email || !password) {
    return res.status(400).json({ message: "fullName/email/password required" });
  }

  const exists = await pool.query(`SELECT 1 FROM users WHERE email=$1`, [email]);
  if ((exists.rowCount ?? 0) > 0) return res.status(409).json({ message: "Email already used" });

  const hash = await bcrypt.hash(password, 10);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const u = await client.query(
      `INSERT INTO users(full_name, email, password_hash, role, status)
       VALUES ($1,$2,$3,'ADMIN','ACTIVE')
       RETURNING id`,
      [fullName, email, hash]
    );

    const userId = u.rows[0].id as string;

    await client.query(`INSERT INTO users_admin(user_id) VALUES ($1)`, [userId]);

    await client.query("COMMIT");
    return res.status(201).json({ id: userId, role: "ADMIN", status: "ACTIVE" });
  } catch (e: any) {
    await client.query("ROLLBACK");
    return res.status(500).json({ message: "Create admin failed", detail: e?.message });
  } finally {
    client.release();
  }
});

// List Admins
adminRouter.get("/admins", async (_req, res) => {
  const r = await pool.query(
    `SELECT u.id, u.full_name, u.email, u.status, u.created_at, u.updated_at
     FROM users u
     INNER JOIN users_admin a ON a.user_id = u.id
     WHERE u.role = 'ADMIN'
     ORDER BY u.created_at DESC`
  );

  res.json(r.rows);
});

/**
 * GET /admin/users?role=SELLER&page=1&limit=10&q=aya
 */
adminRouter.get("/users", async (req, res) => {
  const role = (req.query.role as string | undefined)?.toUpperCase();
  const q = (req.query.q as string | undefined)?.trim();
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(req.query.limit || 10)));
  const offset = (page - 1) * limit;
  const status = (req.query.status as string | undefined)?.toUpperCase();

  const params: any[] = [];
  const where: string[] = [];

  // filtre role optionnel
  if (role) {
    params.push(role);
    where.push(`role = $${params.length}`);
  }

  // recherche optionnelle (email / full_name)
  if (q) {
    params.push(`%${q}%`);
    where.push(`(email ILIKE $${params.length} OR full_name ILIKE $${params.length})`);
  }
  if (status) {
  params.push(status);
  where.push(`status = $${params.length}`);
}

  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  // total
  const totalRes = await pool.query(
    `SELECT COUNT(*)::int AS total FROM users ${whereSql}`,
    params
  );
  const total = totalRes.rows[0]?.total ?? 0;

  // data
  params.push(limit);
  params.push(offset);

  const dataRes = await pool.query(
    `SELECT id, full_name, email, role, status, created_at, updated_at
     FROM users
     ${whereSql}
     ORDER BY created_at DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  res.json({
    page,
    limit,
    total,
    items: dataRes.rows,
  });
});

/**
 * POST /admin/users
 * body: { fullName, email, password, role }
 */
adminRouter.post("/users", async (req, res) => {
  const { fullName, email, password, role } = req.body as {
    fullName: string;
    email: string;
    password: string;
    role: "ADMIN" | "SELLER" | "CLIENT" | "INFLUENCER";
  };

  if (!fullName || !email || !password || !role) {
    return res.status(400).json({ message: "fullName/email/password/role required" });
  }

  const exists = await pool.query(`SELECT 1 FROM users WHERE email=$1`, [email]);
  if ((exists.rowCount ?? 0) > 0) return res.status(409).json({ message: "Email already used" });

  const hash = await bcrypt.hash(password, 10);

  // règle simple: admin actif direct, le reste en attente (modifiable)
  const status = role === "ADMIN" ? "ACTIVE" : "PENDING";

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const u = await client.query(
      `INSERT INTO users(full_name, email, password_hash, role, status)
       VALUES ($1,$2,$3,$4,$5)
       RETURNING id, full_name, email, role, status, created_at`,
      [fullName, email, hash, role, status]
    );

    const userId = u.rows[0].id as string;

    // IMPORTANT: il faut que les tables enfants acceptent insertion minimale
    if (role === "ADMIN") {
      await client.query(`INSERT INTO users_admin(user_id) VALUES ($1)`, [userId]);
    } else if (role === "SELLER") {
      await client.query(`INSERT INTO users_seller(user_id) VALUES ($1)`, [userId]);
    } else if (role === "CLIENT") {
      await client.query(`INSERT INTO users_client(user_id) VALUES ($1)`, [userId]);
    } else if (role === "INFLUENCER") {
      await client.query(`INSERT INTO users_influencer(user_id) VALUES ($1)`, [userId]);
    }

    await client.query("COMMIT");
    return res.status(201).json(u.rows[0]);
  } catch (e: any) {
    await client.query("ROLLBACK");
  console.error("Create user failed:", e); // <-- IMPORTANT pour voir le vrai bug
  return res.status(500).json({
    message: "Create user failed",
    detail: e?.message,
    code: e?.code,
  });
  } finally {
    client.release();
  }
});

//Endpoint “compteurs” pour sidebar
adminRouter.get("/stats/user-counts", async (_req, res) => {
  const r = await pool.query(`
    SELECT role, status, COUNT(*)::int AS count
    FROM users
    GROUP BY role, status
  `);

  // format pratique front
  const out: any = {
    SELLER: { PENDING: 0, ACTIVE: 0, REJECTED: 0, SUSPENDED: 0 },
    INFLUENCER: { PENDING: 0, ACTIVE: 0, REJECTED: 0, SUSPENDED: 0 },
    CLIENT: { PENDING: 0, ACTIVE: 0, REJECTED: 0, SUSPENDED: 0 },
    ADMIN: { PENDING: 0, ACTIVE: 0, REJECTED: 0, SUSPENDED: 0 },
    TOTAL: 0,
  };

  for (const row of r.rows) {
    const role = row.role;
    const status = row.status;
    const count = row.count;
    if (out[role]) out[role][status] = count;
    out.TOTAL += count;
  }

  res.json(out);
});


//Endpoint “Valider / Rejeter” (update status)
adminRouter.patch("/users/:id/status", async (req, res) => {
  const { id } = req.params;
  const { status } = req.body as { status: "ACTIVE" | "REJECTED" | "SUSPENDED" };

  if (!status) return res.status(400).json({ message: "status required" });

  // règles simples: autoriser uniquement certains status
  if (!["ACTIVE", "REJECTED", "SUSPENDED"].includes(status)) {
    return res.status(400).json({ message: "Invalid status" });
  }

  // option : limiter à SELLER/INFLUENCER
  const check = await pool.query(`SELECT role FROM users WHERE id=$1`, [id]);
  if (check.rowCount === 0) return res.status(404).json({ message: "User not found" });

  const role = check.rows[0].role as string;
  if (!["SELLER", "INFLUENCER"].includes(role)) {
    return res.status(400).json({ message: "Only SELLER/INFLUENCER can be validated/rejected" });
  }

  const r = await pool.query(
    `UPDATE users
     SET status=$1, updated_at=now()
     WHERE id=$2
     RETURNING id, email, role, status`,
    [status, id]
  );

  res.json(r.rows[0]);
});

adminRouter.get("/dashboard/summary", async (_req, res) => {
  const qUsers = await pool.query(`SELECT COUNT(*)::int AS total FROM users`);
  const qPendingSellers = await pool.query(`SELECT COUNT(*)::int AS total FROM users WHERE role='SELLER' AND status='PENDING'`);
  const qPendingInfluencers = await pool.query(`SELECT COUNT(*)::int AS total FROM users WHERE role='INFLUENCER' AND status='PENDING'`);

  // si tu n'as pas encore orders/commissions -> renvoyer 0
  const qSales = await pool.query(`SELECT COALESCE(SUM(total_cents),0)::int AS total FROM orders WHERE status IN ('PAID','SHIPPED','DELIVERED')`);
  const qCom = await pool.query(`SELECT COALESCE(SUM(commission_cents),0)::int AS total FROM commissions WHERE status IN ('APPROVED','PAID')`);

  res.json({
    totalUsers: qUsers.rows[0].total,
    pendingSellers: qPendingSellers.rows[0].total,
    pendingInfluencers: qPendingInfluencers.rows[0].total,
    totalSalesCents: qSales.rows[0].total,
    totalCommissionsCents: qCom.rows[0].total,
  });
});

adminRouter.get("/dashboard/sales-by-category", async (_req, res) => {
  const r = await pool.query(`
    SELECT c.name AS category, COALESCE(SUM(oi.line_total_cents),0)::int AS total_cents
    FROM order_items oi
    JOIN products p ON p.id = oi.product_id
    LEFT JOIN categories c ON c.id = p.category_id
    GROUP BY c.name
    ORDER BY total_cents DESC
    LIMIT 10
  `);

  res.json(r.rows.map((x) => ({ category: x.category ?? "Autre", totalCents: x.total_cents })));
});

adminRouter.get("/dashboard/user-activity", async (_req, res) => {
  const r = await pool.query(`
    SELECT to_char(date_trunc('week', created_at), 'YYYY-MM-DD') AS week,
           COUNT(*)::int AS count
    FROM users
    GROUP BY date_trunc('week', created_at)
    ORDER BY date_trunc('week', created_at) DESC
    LIMIT 8
  `);

  res.json(r.rows.reverse()); // du plus ancien au plus récent
});

adminRouter.get("/dashboard/recent-activities", async (_req, res) => {
  const r = await pool.query(`
    SELECT full_name, role, status, created_at
    FROM users
    ORDER BY created_at DESC
    LIMIT 10
  `);

  res.json(r.rows.map(u => ({
    user: u.full_name,
    action: "Nouvelle inscription",
    date: u.created_at,
    status: u.status,
    role: u.role,
  })));
});