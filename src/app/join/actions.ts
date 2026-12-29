'use server';

import { headers } from 'next/headers';
import { allowed, submitMembership } from '../api/membership/submit';

const limits = { full_name: 120, email: 254, phone: 40, location: 150, creative_discipline: 80, experience_level: 80, instagram_username: 100, portfolio_url: 500, reason_for_joining: 1500 } as const;
type Values = Record<keyof typeof limits, string> & { consent_given: boolean };
export type JoinState = { status: 'idle' | 'error' | 'success'; message: string; values: Values };

export async function submitApplication(_previous: JoinState, formData: FormData): Promise<JoinState> {
  const fields = Object.keys(limits) as (keyof typeof limits)[];
  const values = Object.fromEntries(fields.map(key => [key, String(formData.get(key) ?? '').slice(0, limits[key])])) as Record<keyof typeof limits, string>;
  const draft: Values = { ...values, consent_given: formData.get('consent_given') === 'on' };
  const fail = (message: string): JoinState => ({ status: 'error', message, values: draft });
  if (fields.some(key => typeof formData.get(key) !== 'string' && formData.has(key) || String(formData.get(key) ?? '').length > limits[key])) return fail('One or more answers exceed the permitted length.');
  if (!allowed(await headers())) return fail('Too many attempts. Please wait a few minutes before trying again.');
  const result = await submitMembership({ ...draft, website_confirm: formData.get('website_confirm') });
  return result.ok ? { status: 'success', message: result.message, values: { full_name: '', email: '', phone: '', location: '', creative_discipline: '', experience_level: '', instagram_username: '', portfolio_url: '', reason_for_joining: '', consent_given: false } } : fail(result.message);
}
