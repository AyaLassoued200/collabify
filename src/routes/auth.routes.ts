import { Router } from "express";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { pool } from "../db";
import { signAccessToken, signRefreshToken, verifyRefresh } from "../utils/jwt";
import { auth, AuthedRequest } from "../middleware/auth";

export const authRouter = Router();

function sha256(s: string) {
  return crypto.createHash("sha256").update(s).digest("hex");
}

function getUserIdFromJwt(decoded: any): string {
  return String(decoded.sub || decoded.subject);
}

// LOGIN
authRouter.post("/login", async (req, res) => {
  const { email, password } = req.body as { email: string; password: string };
  if (!email || !password) return res.status(400).json({ message: "email/password required" });

  const r = await pool.query(
    `SELECT id, email, password_hash, role, status, full_name
     FROM users
     WHERE email = $1`,
    [email]
  );
  const user = r.rows[0];
  if (!user) return res.status(401).json({ message: "Invalid credentials" });

  if (user.status && user.status !== "ACTIVE") {
    return res.status(403).json({ message: "Account not active" });
  }

  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) return res.status(401).json({ message: "Invalid credentials" });

  const accessToken = signAccessToken({ id: user.id, role: user.role });
  const refreshToken = signRefreshToken({ id: user.id, role: user.role });

  const days = Number(process.env.REFRESH_TOKEN_DAYS || "7");
  await pool.query(
    `INSERT INTO sessions(user_id, refresh_token_hash, user_agent, ip_address, expires_at)
     VALUES ($1, $2, $3, $4, now() + ($5 || ' days')::interval)`,
    [user.id, sha256(refreshToken), req.headers["user-agent"] ?? null, req.ip, String(days)]
  );

  res.json({
    accessToken,
    refreshToken,
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
      fullName: user.full_name,
    },
  });
});

// REFRESH (rotation)
authRouter.post("/refresh", async (req, res) => {
  const { refreshToken } = req.body as { refreshToken: string };
  if (!refreshToken) return res.status(400).json({ message: "refreshToken required" });

  let decoded: any;
  try {
    decoded = verifyRefresh(refreshToken);
  } catch {
    return res.status(401).json({ message: "Invalid refresh token" });
  }

  const userId = getUserIdFromJwt(decoded);
  const role = String((decoded as any).role);

  const session = await pool.query(
    `SELECT id FROM sessions
     WHERE user_id=$1
       AND refresh_token_hash=$2
       AND revoked_at IS NULL
       AND expires_at > now()`,
    [userId, sha256(refreshToken)]
  );

  if ((session.rowCount ?? 0) === 0) {
    return res.status(401).json({ message: "Refresh session not found" });
  }

  const newAccess = signAccessToken({ id: userId, role });
  const newRefresh = signRefreshToken({ id: userId, role });

  const days = Number(process.env.REFRESH_TOKEN_DAYS || "7");
  await pool.query(
    `UPDATE sessions
     SET refresh_token_hash=$1, created_at=now(), expires_at=now() + ($2 || ' days')::interval
     WHERE id=$3`,
    [sha256(newRefresh), String(days), session.rows[0].id]
  );

  res.json({ accessToken: newAccess, refreshToken: newRefresh });
});

// ME
authRouter.get("/me", auth, async (req: AuthedRequest, res) => {
  const r = await pool.query(
    `SELECT id, email, role, status, full_name, created_at, updated_at
     FROM users
     WHERE id=$1`,
    [req.user!.id]
  );
  if ((r.rowCount ?? 0) === 0) return res.status(404).json({ message: "User not found" });
  res.json(r.rows[0]);
});

// LOGOUT (revoke)
authRouter.post("/logout", async (req, res) => {
  const { refreshToken } = req.body as { refreshToken?: string };
  if (!refreshToken) return res.json({ ok: true });

  await pool.query(
    `UPDATE sessions SET revoked_at=now() WHERE refresh_token_hash=$1`,
    [sha256(refreshToken)]
  );
  res.json({ ok: true });
});

// SIGNUP
authRouter.post("/signup", async (req, res) => {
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
  if ((exists.rowCount ?? 0) > 0) {
    return res.status(409).json({ message: "Email already used" });
  }

  const hash = await bcrypt.hash(password, 10);
  const status = role === "ADMIN" ? "ACTIVE" : "PENDING";

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const u = await client.query(
      `INSERT INTO users(full_name, email, password_hash, role, status)
       VALUES ($1,$2,$3,$4,$5)
       RETURNING id, role, status`,
      [fullName, email, hash, role, status]
    );

    const userId = u.rows[0].id as string;

    // ⚠️ SELLER : si ta table users_seller a des NOT NULL, cette insertion peut échouer.
    // Idéalement : rendre ces champs nullable au signup puis compléter plus tard.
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
    res.status(201).json({ id: userId, role, status });
  } catch (e: any) {
    await client.query("ROLLBACK");
    res.status(500).json({ message: "Signup failed", detail: e?.message });
  } finally {
    client.release();
  }
});