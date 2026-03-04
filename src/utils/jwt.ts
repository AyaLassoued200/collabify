import jwt, { type SignOptions, type JwtPayload } from "jsonwebtoken";

function mustEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env var: ${name}`);
  return v;
}

const ACCESS_SECRET = mustEnv("JWT_SECRET");
const REFRESH_SECRET = mustEnv("JWT_REFRESH_SECRET");

function expiresIn(value: string): SignOptions["expiresIn"] {
  // cast contrôlé, car jsonwebtoken accepte "15m", "7d", etc.
  return value as unknown as SignOptions["expiresIn"];
}

export function signAccessToken(user: { id: string; role: string }) {
  const opts: SignOptions = { expiresIn: expiresIn(process.env.ACCESS_TOKEN_TTL || "15m") };
  return jwt.sign({ role: user.role }, ACCESS_SECRET, { ...opts, subject: user.id });
}

export function signRefreshToken(user: { id: string; role: string }) {
  const days = Number(process.env.REFRESH_TOKEN_DAYS || "7");
  const opts: SignOptions = { expiresIn: expiresIn(`${days}d`) };
  return jwt.sign({ role: user.role }, REFRESH_SECRET, { ...opts, subject: user.id });
}

export function verifyAccess(token: string): JwtPayload {
  return jwt.verify(token, ACCESS_SECRET) as JwtPayload;
}

export function verifyRefresh(token: string): JwtPayload {
  return jwt.verify(token, REFRESH_SECRET) as JwtPayload;
}