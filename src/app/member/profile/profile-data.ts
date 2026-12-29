import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { memberConfig, type Member } from '../member-auth';

export type ProfileValues = {
  display_name: string; location: string; creative_discipline: string; experience_level: string;
  phone: string; instagram_username: string; portfolio_url: string; bio: string;
};
export const disciplines = ['Design','Media','Content Creation','Technology','Music and Arts','Creative Business','Other'] as const;
export const levels = ['Beginner','Intermediate','Experienced'] as const;
export function profileClient() {
  const config = memberConfig();
  if (!config) throw new Error('Profile service not configured');
  return createClient(config.url, config.secret, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}
export function fallbackProfile(member: Member): ProfileValues {
  return {
    display_name: member.full_name, location: member.location, creative_discipline: member.creative_discipline,
    experience_level: member.experience_level, phone: member.phone ?? '', instagram_username: member.instagram_username ?? '',
    portfolio_url: member.portfolio_url ?? '', bio: '',
  };
}
export async function readProfile(member: Member): Promise<{ values: ProfileValues; available: boolean; updatedAt: string | null }> {
  const fallback = fallbackProfile(member);
  try {
    const { data, error } = await profileClient().from('member_profiles')
      .select('display_name,location,creative_discipline,experience_level,phone,instagram_username,portfolio_url,bio,updated_at')
      .eq('application_id', member.id).eq('auth_user_id', member.auth_user_id).maybeSingle();
    if (error) return { values: fallback, available: false, updatedAt: null };
    if (!data) return { values: fallback, available: true, updatedAt: null };
    const { updated_at, ...values } = data;
    return { values: values as ProfileValues, available: true, updatedAt: updated_at as string };
  } catch { return { values: fallback, available: false, updatedAt: null }; }
}
