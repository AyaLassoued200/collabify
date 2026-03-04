import { Router } from "express";
import { pool } from "../db";
import { auth, AuthedRequest } from "../middleware/auth";

export const adminCommissionsRouter = Router();

function adminOnly(req: AuthedRequest, res: any, next: any) {
  if (!req.user || req.user.role !== "ADMIN") return res.status(403).json({ message: "Forbidden" });
  next();
}

/** month: "YYYY-MM" -> periodStart = YYYY-MM-01 */
function periodStartFromMonth(month: string) {
  return `${month}-01`;
}

/** periodEnd = first day of next month (exclusive) */
function periodEndSql() {
  // Postgres: ($1::date + interval '1 month')
  return `($1::date + INTERVAL '1 month')::date`;
}

/**
 * GET /admin/commissions/summary?month=YYYY-MM
 * Retourne:
 * - sellers: base ventes + commission admin sur ventes
 * - influencers: base collabs + commission admin sur collabs
 * - paid status basé sur admin_commission_payouts
 */
adminCommissionsRouter.get("/summary", auth, adminOnly, async (req, res) => {
  const month = String(req.query.month || "");
  if (!month.match(/^\d{4}-\d{2}$/)) {
    return res.status(400).json({ message: "month required format YYYY-MM" });
  }

  const start = periodStartFromMonth(month); // ex: 2026-02-01

  // 1) Settings (rates)
  const settingsR = await pool.query(
    `SELECT sales_fee_percent, collab_fee_percent, collab_fee_flat_cents
     FROM admin_settings
     WHERE id=1`
  );

  const salesFeePercent = Number(settingsR.rows[0]?.sales_fee_percent ?? 5);
  const collabFeePercent = Number(settingsR.rows[0]?.collab_fee_percent ?? 10);
  const collabFeeFlatCents = Number(settingsR.rows[0]?.collab_fee_flat_cents ?? 0);

  // 2) SELLERS base = ventes (order_items)
  const sellersR = await pool.query(
    `
    SELECT
      u.id AS seller_id,
      u.full_name AS seller_name,
      u.email AS seller_email,
      us.shop_name,
      COALESCE(SUM(oi.line_total_cents),0)::int AS sales_cents
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
    JOIN users u ON u.id = oi.seller_id
    JOIN users_seller us ON us.user_id = u.id
    WHERE o.status IN ('PAID','SHIPPED','DELIVERED')
      AND o.created_at >= $1::date
      AND o.created_at < ${periodEndSql()}
    GROUP BY u.id, u.full_name, u.email, us.shop_name
    ORDER BY sales_cents DESC
    `,
    [start]
  );

  // 3) INFLUENCERS base = collabs approved (collaborations)
  const influencersR = await pool.query(
    `
    SELECT
      u.id AS influencer_id,
      u.full_name AS influencer_name,
      u.email AS influencer_email,
      COUNT(*)::int AS collab_count,
      COALESCE(SUM(c.collab_amount_cents),0)::int AS revenue_cents
    FROM collaborations c
    JOIN users u ON u.id = c.influencer_id
    WHERE c.status = 'APPROVED'
      AND c.created_at >= $1::date
      AND c.created_at < ${periodEndSql()}
    GROUP BY u.id, u.full_name, u.email
    ORDER BY collab_count DESC
    `,
    [start]
  );

  // 4) Paid status: on lit admin_commission_payouts pour la période
  // - payout_type = 'SALES' (vendeur) ou 'COLLAB' (influenceur)
  // - status = 'PAID' si payé
  const payoutsR = await pool.query(
    `
    SELECT
      payout_type,
      seller_id,
      influencer_id,
      fee_amount_cents,
      status,
      paid_at
    FROM admin_commission_payouts
    WHERE period_start = $1::date
      AND period_end = ${periodEndSql()}
    `,
    [start]
  );

  const paidSeller = new Map<string, any>();
  const paidInflu = new Map<string, any>();

  for (const p of payoutsR.rows) {
    if (p.payout_type === "SALES" && p.seller_id) {
      paidSeller.set(String(p.seller_id), p);
    }
    if (p.payout_type === "COLLAB" && p.influencer_id) {
      paidInflu.set(String(p.influencer_id), p);
    }
  }

  // 5) Format response
  const sellers = sellersR.rows.map((s: any) => {
    const base = Number(s.sales_cents || 0);
    const fee = Math.round(base * (salesFeePercent / 100));
    const paid = paidSeller.get(String(s.seller_id));

    return {
      sellerId: s.seller_id,
      sellerName: s.seller_name,
      sellerEmail: s.seller_email,
      shopName: s.shop_name,
      baseAmountCents: base,
      feePercent: salesFeePercent,
      feeAmountCents: fee,
      paid: paid?.status === "PAID",
      paidAt: paid?.paid_at ?? null,
    };
  });

  const influencers = influencersR.rows.map((i: any) => {
    const revenue = Number(i.revenue_cents || 0);
    const count = Number(i.collab_count || 0);

    // commission admin sur collab: % sur montant + flat * count (simple)
    const fee = Math.round(revenue * (collabFeePercent / 100)) + count * collabFeeFlatCents;

    const paid = paidInflu.get(String(i.influencer_id));

    return {
      influencerId: i.influencer_id,
      influencerName: i.influencer_name,
      influencerEmail: i.influencer_email,
      collabCount: count,
      baseAmountCents: revenue,
      feePercent: collabFeePercent,
      flatFeeCents: collabFeeFlatCents,
      feeAmountCents: fee,
      paid: paid?.status === "PAID",
      paidAt: paid?.paid_at ?? null,
    };
  });

  res.json({
    month,
    periodStart: start,
    periodEnd: null, // optionnel côté UI
    rates: { salesFeePercent, collabFeePercent, collabFeeFlatCents },
    sellers,
    influencers,
  });
});

/**
 * POST /admin/commissions/pay
 * body:
 * {
 *   month: "YYYY-MM",
 *   payoutType: "SALES"|"COLLAB",
 *   sellerId?: uuid,
 *   influencerId?: uuid,
 *   baseAmountCents: number,
 *   feePercent: number,
 *   feeAmountCents: number,
 *   note?: string
 * }
 *
 * -> crée ou met à jour admin_commission_payouts pour la période
 */
adminCommissionsRouter.post("/pay", auth, adminOnly, async (req, res) => {
  const {
    month,
    payoutType,
    sellerId,
    influencerId,
    baseAmountCents,
    feePercent,
    feeAmountCents,
    note,
  } = req.body as {
    month: string;
    payoutType: "SALES" | "COLLAB";
    sellerId?: string;
    influencerId?: string;
    baseAmountCents: number;
    feePercent: number;
    feeAmountCents: number;
    note?: string;
  };

  if (!month || !month.match(/^\d{4}-\d{2}$/)) return res.status(400).json({ message: "month invalid" });
  if (!["SALES", "COLLAB"].includes(payoutType)) return res.status(400).json({ message: "payoutType invalid" });

  if (payoutType === "SALES" && !sellerId) return res.status(400).json({ message: "sellerId required for SALES" });
  if (payoutType === "COLLAB" && !influencerId) return res.status(400).json({ message: "influencerId required for COLLAB" });

  if (!Number.isFinite(baseAmountCents) || baseAmountCents < 0) return res.status(400).json({ message: "baseAmountCents invalid" });
  if (!Number.isFinite(feePercent) || feePercent < 0) return res.status(400).json({ message: "feePercent invalid" });
  if (!Number.isFinite(feeAmountCents) || feeAmountCents < 0) return res.status(400).json({ message: "feeAmountCents invalid" });

  const start = periodStartFromMonth(month);

  // On fait un "upsert" logique: si déjà une ligne pour (type + entity + period) on update
  // Comme tu n'as pas de contrainte unique en DB (pas visible dans la capture),
  // on fait: chercher -> update sinon insert.
  const existing = await pool.query(
    `
    SELECT id FROM admin_commission_payouts
    WHERE payout_type = $1
      AND period_start = $2::date
      AND period_end = ${periodEndSql()}
      AND (
        ($1='SALES' AND seller_id = $3::uuid)
        OR
        ($1='COLLAB' AND influencer_id = $4::uuid)
      )
    LIMIT 1
    `,
    [payoutType, start, sellerId ?? null, influencerId ?? null]
  );

  if ((existing.rowCount ?? 0) > 0) {
    const id = existing.rows[0].id;

    const upd = await pool.query(
      `
      UPDATE admin_commission_payouts
      SET
        base_amount_cents = $1,
        fee_percent = $2,
        fee_amount_cents = $3,
        status = 'PAID',
        paid_at = now(),
        note = $4
      WHERE id = $5
      RETURNING *
      `,
      [baseAmountCents, feePercent, feeAmountCents, note ?? null, id]
    );

    return res.json({ ok: true, payout: upd.rows[0] });
  }

  const ins = await pool.query(
    `
    INSERT INTO admin_commission_payouts(
      payout_type, seller_id, influencer_id,
      period_start, period_end,
      base_amount_cents, fee_percent, fee_amount_cents,
      status, paid_at, note
    )
    VALUES (
      $1, $2, $3,
      $4::date, ${periodEndSql()},
      $5, $6, $7,
      'PAID', now(), $8
    )
    RETURNING *
    `,
    [
      payoutType,
      sellerId ?? null,
      influencerId ?? null,
      start,
      baseAmountCents,
      feePercent,
      feeAmountCents,
      note ?? null,
    ]
  );

  res.json({ ok: true, payout: ins.rows[0] });
});

/**
 * GET /admin/commissions/history?limit=50&type=SALES|COLLAB
 */
adminCommissionsRouter.get("/history", auth, adminOnly, async (req, res) => {
  const limit = Math.min(100, Math.max(1, Number(req.query.limit || 50)));
  const type = String(req.query.type || "").toUpperCase();

  const where: string[] = ["1=1"];
  const params: any[] = [];

  if (type === "SALES" || type === "COLLAB") {
    params.push(type);
    where.push(`p.payout_type = $${params.length}`);
  }

  params.push(limit);

  const r = await pool.query(
    `
    SELECT
      p.id,
      p.payout_type,
      p.seller_id,
      p.influencer_id,
      p.period_start,
      p.period_end,
      p.base_amount_cents,
      p.fee_percent,
      p.fee_amount_cents,
      p.status,
      p.paid_at,
      p.note,
      p.created_at,

      us.full_name AS seller_name,
      us.email AS seller_email,

      ui.full_name AS influencer_name,
      ui.email AS influencer_email
    FROM admin_commission_payouts p
    LEFT JOIN users us ON us.id = p.seller_id
    LEFT JOIN users ui ON ui.id = p.influencer_id
    WHERE ${where.join(" AND ")}
    ORDER BY COALESCE(p.paid_at, p.created_at) DESC
    LIMIT $${params.length}
    `,
    params
  );

  res.json(r.rows);
});