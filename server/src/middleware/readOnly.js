// SaaS read-only mode: while a company's subscription is inactive (trial expired, suspended, cancelled) every write to the
// admin API is refused with 402 so the data stays intact but nothing new can be created. Settings and notifications stay
// writable so the admin can still fix contact details and clear alerts; Billing is mounted before this guard.
import { companyState } from '../services/saasService.js';
import { isEffectivelyVerified } from '../services/verifyEmailService.js';
import { AppError } from '../lib/errors.js';

const ALLOW = [/^\/settings\/company/, /^\/notifications/, /^\/auth/];
/** Sign-up not confirmed yet → nothing in the admin API works (403) until the email link is clicked. */
// Read-only endpoints an unverified account may still call (the verify screen needs the support contacts).
const UNVERIFIED_OK = new Set(['GET /billing/state']);
export async function verifiedGuard(req, _res, next) {
  try {
    if (UNVERIFIED_OK.has(`${req.method} ${req.path.replace(/\/$/, '')}`)) return next();
    if (await isEffectivelyVerified(req.user)) return next();
    return next(new AppError(403, 'EMAIL_UNVERIFIED', 'Please confirm your email address to continue', { email: req.user.email }));
  } catch (e) { next(e); }
}

export async function readOnlyGuard(req, _res, next) {
  try {
    if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return next();
    if (ALLOW.some((r) => r.test(req.path))) return next();
    const st = await companyState(req.companyId);
    if (st.saas && st.readOnly) return next(new AppError(402, 'SUBSCRIPTION_INACTIVE', st.status === 'trial_expired' ? 'Your free trial has ended. Choose a plan from Billing to continue.' : 'Your subscription is not active. Renew it from Billing to continue.', { status: st.status }));
    next();
  } catch (e) { next(e); }
}
