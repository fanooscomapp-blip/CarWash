// Resolve a company from its public code (used by /s/:code, /p/join/:code and other unauthenticated pages).
import { sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import { AppError } from './errors.js';

export async function companyByCode(code) {
  if (!code || !/^[A-Za-z0-9]{3,20}$/.test(String(code))) return null;
  return db.query.companies.findFirst({ where: sql`upper(code) = ${String(code).toUpperCase()}` });
}

/** Same, but throws a 404 the client can show as "unknown company link". */
export async function requireCompanyByCode(code) {
  const c = await companyByCode(code);
  if (!c) throw new AppError(404, 'COMPANY_NOT_FOUND', 'This link does not belong to any company');
  return c;
}

/** Single-tenant fallback: when exactly one company exists (classic self-hosted install) use it, otherwise null. */
export async function soleCompany() {
  const rows = await db.query.companies.findMany({ limit: 2 });
  return rows.length === 1 ? rows[0] : null;
}
