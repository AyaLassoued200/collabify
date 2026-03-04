import { Router } from "express";
import { pool } from "../db";
import { auth, AuthedRequest } from "../middleware/auth";

export const adminDashboardRouter = Router();

function adminOnly(req: AuthedRequest, res: any, next: any) {
  if (!req.user || req.user.role !== "ADMIN") return res.status(403).json({ message: "Forbidden" });
  next();
}

/**
 * GET /admin/dashboard/summary
 * KPI : total users, pending sellers, pending influencers, total sales, total commissions (month current)
 */
adminDashboardRouter.get("/summary", auth, adminOnly, async (_req, res) => {
  // total users
  const totalUsersR = await pool.query(`SELECT COUNT(*)::int AS n FROM users`);

  // pending sellers/influencers
  const pendingSellersR = await pool.query(
    `SELECT COUNT(*)::int AS n FROM users WHERE role='SELLER' AND status='PENDING'`
  );
  const pendingInfluencersR = await pool.query(
    `SELECT COUNT(*)::int AS n FROM users WHERE role='INFLUENCER' AND status='PENDING'`
  );

  // total sales (month current) => orders.total_cents
  const salesR = await pool.query(`
    SELECT COALESCE(SUM(o.total_cents),0)::int AS total_cents
    FROM orders o
    WHERE o.created_at >= date_trunc('month', now())
      AND o.created_at <  date_trunc('month', now()) + interval '1 month'
      AND o.status IN ('PAID','SHIPPED','DELIVERED')
  `);

  // total commissions (month current) => admin_commission_payouts.fee_amount_cents
  const commR = await pool.query(`
    SELECT COALESCE(SUM(p.fee_amount_cents),0)::int AS total_cents
    FROM admin_commission_payouts p
    WHERE p.period_start >= date_trunc('month', now())::date
      AND p.period_start <  (date_trunc('month', now()) + interval '1 month')::date
  `);

  res.json({
    totalUsers: totalUsersR.rows[0].n,
    pendingSellers: pendingSellersR.rows[0].n,
    pendingInfluencers: pendingInfluencersR.rows[0].n,
    totalSalesCents: salesR.rows[0].total_cents,
    totalCommissionsCents: commR.rows[0].total_cents,
  });
});

/**
 * GET /admin/dashboard/user-activity
 * simple : inscriptions groupées par semaine (sur 5 dernières semaines)
 */
adminDashboardRouter.get("/user-activity", auth, adminOnly, async (_req, res) => {
  const r = await pool.query(`
    SELECT
      to_char(date_trunc('week', created_at), 'YYYY-"W"IW') AS week,
      COUNT(*)::int AS count
    FROM users
    WHERE created_at >= now() - interval '35 days'
    GROUP BY 1
    ORDER BY 1 ASC
  `);

  // format attendu : [{week:"Semaine 1", count:12}] => on garde week string
  res.json(r.rows.map((x: any) => ({ week: x.week, count: x.count })));
});

/**
 * GET /admin/dashboard/sales-by-category
 * Top 10 categories selon order_items.line_total_cents
 */
adminDashboardRouter.get("/sales-by-category", auth, adminOnly, async (_req, res) => {
  const r = await pool.query(`
    SELECT
      c.name AS category,
      COALESCE(SUM(oi.line_total_cents),0)::int AS total_cents
    FROM order_items oi
    JOIN products p ON p.id = oi.product_id
    JOIN categories c ON c.id = p.category_id
    JOIN orders o ON o.id = oi.order_id
    WHERE o.status IN ('PAID','SHIPPED','DELIVERED')
      AND o.created_at >= date_trunc('month', now())
      AND o.created_at <  date_trunc('month', now()) + interval '1 month'
    GROUP BY c.name
    ORDER BY total_cents DESC
    LIMIT 10
  `);

  res.json(r.rows);
});

/**
 * GET /admin/dashboard/recent-activities
 * simple table UI : derniers users + dernières commandes + dernières collabs
 */
adminDashboardRouter.get("/recent-activities", auth, adminOnly, async (_req, res) => {
  const usersR = await pool.query(`
    SELECT full_name AS user, 'Nouvelle inscription' AS action, created_at AS date, status
    FROM users
    ORDER BY created_at DESC
    LIMIT 5
  `);

  const ordersR = await pool.query(`
    SELECT
      u.full_name AS user,
      'Commande créée' AS action,
      o.created_at AS date,
      o.status AS status
    FROM orders o
    JOIN users u ON u.id = o.client_id
    ORDER BY o.created_at DESC
    LIMIT 5
  `);

  const collabsR = await pool.query(`
    SELECT
      inf.full_name AS user,
      'Collaboration' AS action,
      c.created_at AS date,
      c.status AS status
    FROM collaborations c
    JOIN users inf ON inf.id = c.influencer_id
    ORDER BY c.created_at DESC
    LIMIT 5
  `);

  const all = [...usersR.rows, ...ordersR.rows, ...collabsR.rows]
    .sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 10);

  res.json(all);
});