import { Router } from "express";
import { pool } from "../db";
import { auth, AuthedRequest } from "../middleware/auth";

export const adminOrdersRouter = Router();

function adminOnly(req: AuthedRequest, res: any, next: any) {
  if (!req.user || req.user.role !== "ADMIN") {
    return res.status(403).json({ message: "Forbidden" });
  }
  next();
}

/**
 * GET /admin/orders
 * Liste commandes
 */
adminOrdersRouter.get("/", auth, adminOnly, async (req, res) => {
  const r = await pool.query(`
    SELECT 
      o.id,
      o.status,
      o.total_cents,
      o.created_at,
      u.full_name AS client_name,
      u.email AS client_email,
      uc.avatar_url AS client_avatar_url
    FROM orders o
    JOIN users u ON u.id = o.client_id
    LEFT JOIN users_client uc ON uc.user_id = u.id
    ORDER BY o.created_at DESC
  `);

  res.json(r.rows);
});

/**
 * GET /admin/orders/:id
 * Détail commande
 */
adminOrdersRouter.get("/:id", auth, adminOnly, async (req, res) => {
  const id = req.params.id;

  const orderR = await pool.query(`
    SELECT 
      o.*,
      u.full_name AS client_name,
      u.email AS client_email,
      uc.avatar_url AS client_avatar_url
    FROM orders o
    JOIN users u ON u.id = o.client_id
    LEFT JOIN users_client uc ON uc.user_id = u.id
    WHERE o.id=$1
  `, [id]);

  if (orderR.rowCount === 0) return res.status(404).json({ message: "Order not found" });

  const itemsR = await pool.query(
  `
  SELECT 
    oi.id,
    oi.title_snapshot,
    oi.qty,
    oi.unit_price_cents,
    oi.line_total_cents,
    oi.size,
    oi.color,
    oi.delivered_at,
    p.cover_image_url,
    us.shop_name,
    us.logo_url AS shop_logo_url
  FROM order_items oi
  JOIN users_seller us ON us.user_id = oi.seller_id
  JOIN products p ON p.id = oi.product_id
  WHERE oi.order_id=$1
  `,
  [id]
);

  res.json({
    order: orderR.rows[0],
    items: itemsR.rows
  });
});

/**
 * PATCH /admin/orders/items/:itemId/deliver
 * Marquer ligne comme livrée
 */
adminOrdersRouter.patch("/items/:itemId/deliver", auth, adminOnly, async (req, res) => {
  const itemId = req.params.itemId;

  const r = await pool.query(`
    UPDATE order_items
    SET delivered_at = now()
    WHERE id=$1
    RETURNING order_id
  `, [itemId]);

  if (r.rowCount === 0)
    return res.status(404).json({ message: "Item not found" });

  const orderId = r.rows[0].order_id;

  // Vérifier si toutes les lignes sont livrées
  const checkR = await pool.query(`
    SELECT COUNT(*)::int AS remaining
    FROM order_items
    WHERE order_id=$1 AND delivered_at IS NULL
  `, [orderId]);

  if (checkR.rows[0].remaining === 0) {
    await pool.query(`
      UPDATE orders
      SET status='DELIVERED', updated_at=now()
      WHERE id=$1
    `, [orderId]);
  }

  res.json({ ok: true });
});