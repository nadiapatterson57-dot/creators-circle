import 'server-only';
import { createClient } from '@supabase/supabase-js';

const DISCIPLINES = ['Design', 'Media', 'Content Creation', 'Technology', 'Music and Arts', 'Creative Business', 'Other'];
const LEVELS = ['Beginner', 'Intermediate', 'Experienced'];
const WINDOW = 10 * 60 * 1000;
const buckets = new Map<string, { count: number; expires: number }>();
const received = 'Your application has been received. If you have already applied, you do not need to submit another application. Our team will review it.';

function outcome(status: number, message: string, ok = false) { return { status, message, ok }; }
// Best-effort local throttling only; use a shared rate limiter / CAPTCHA before public deployment.
export function allowed(headers: { get(name: string): string | null }) {
  const now = Date.now();
  for (const [key, value] of buckets) if (value.expires <= now) buckets.delete(key);
  const key = (headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local').slice(0, 128);
  const bucket = buckets.get(key);
  if (bucket) {
    if (bucket.count >= 8) return false;
    bucket.count += 1;
    return true;
  }
  if (buckets.size >= 2000) return false;
  buckets.set(key, { count: 1, expires: now + WINDOW });
  return true;
}

export async function submitMembership(parsed: unknown) {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return outcome(400, 'Invalid application.');
  const input = parsed as Record<string, unknown>;
  if (input.website_confirm) return outcome(400, 'Unable to submit this application.');
  const stringFields = ['full_name','email','phone','location','creative_discipline','experience_level','instagram_username','portfolio_url','reason_for_joining'];
  if (stringFields.some(key => input[key] !== undefined && typeof input[key] !== 'string')) return outcome(400, 'Invalid application field.');
  const text = (key: string) => typeof input[key] === 'string' ? (input[key] as string).trim() : '';
  const full_name = text('full_name');
  const email = text('email').toLowerCase();
  const location = text('location');
  const creative_discipline = text('creative_discipline');
  const experience_level = text('experience_level');
  const phone = text('phone');
  const instagram_username = text('instagram_username');
  const portfolio_url = text('portfolio_url');
  const reason_for_joining = text('reason_for_joining');
  if (full_name.length < 2 || full_name.length > 120) return outcome(400, 'Please enter a valid full name.');
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return outcome(400, 'Please enter a valid email address.');
  if (location.length < 2 || location.length > 150) return outcome(400, 'Please enter a valid location.');
  if (!DISCIPLINES.includes(creative_discipline) || !LEVELS.includes(experience_level)) return outcome(400, 'Please select a discipline and experience level.');
  if (phone.length > 40 || instagram_username.length > 100 || portfolio_url.length > 500 || reason_for_joining.length > 1500) return outcome(400, 'One or more answers exceed the permitted length.');
  if (portfolio_url) {
    try { const url = new URL(portfolio_url); if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) throw new Error('invalid'); }
    catch { return outcome(400, 'Please enter a valid HTTP or HTTPS portfolio link.'); }
  }
  if (input.consent_given !== true) return outcome(400, 'Please agree to the membership application notice.');

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return outcome(503, 'Membership registration is not configured yet. Please contact the community team.');
  if (!key.startsWith('sb_secret_') && !key.startsWith('eyJ')) return outcome(503, 'Membership registration is not configured correctly.');

  try {
    const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
    const { error } = await supabase.from('membership_applications').insert({
      full_name, email, location, creative_discipline, experience_level,
      phone: phone || null, instagram_username: instagram_username || null,
      portfolio_url: portfolio_url || null, reason_for_joining: reason_for_joining || null,
      consent_given: true, consent_notice_version: 'membership-v1',
    });
    // Identical acknowledgement for duplicates, to avoid revealing whether an email is registered.
    if (error?.code === '23505') return outcome(200, received, true);
    if (error) { console.error('Membership insert failed:', error.code); return outcome(503, 'We could not save your application right now. Please try again later.'); }
    return outcome(201, received, true);
  } catch {
    console.error('Membership submission service unavailable');
    return outcome(503, 'We could not save your application right now. Please try again later.');
  }
}
