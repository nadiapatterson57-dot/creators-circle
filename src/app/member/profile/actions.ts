'use server';

import { revalidatePath } from 'next/cache';
import { getMember } from '../member-auth';
import { profileClient, disciplines, levels, type ProfileValues } from './profile-data';

export type ProfileState = { status: 'idle' | 'error' | 'success'; message: string; values: ProfileValues };
const limits: Record<keyof ProfileValues, number> = { display_name: 120, location: 150, creative_discipline: 80, experience_level: 80, phone: 40, instagram_username: 100, portfolio_url: 500, bio: 600 };

export async function saveProfile(_previous: ProfileState, formData: FormData): Promise<ProfileState> {
  const member = await getMember();
  const keys = Object.keys(limits) as (keyof ProfileValues)[];
  const read = (key: keyof ProfileValues) => {
    const value = formData.get(key);
    return typeof value === 'string' ? value.trim() : '';
  };
  const values = Object.fromEntries(keys.map(key => [key, read(key).slice(0, limits[key])])) as ProfileValues;
  const fail = (message: string): ProfileState => ({ status: 'error', message, values });
  if (!member) return fail('Your session expired or your membership is no longer approved. Sign in again.');
  if (keys.some(key => (typeof formData.get(key) !== 'string' && formData.has(key)) || read(key).length > limits[key])) return fail('One or more fields exceed their permitted length.');
  if (values.display_name.length < 2 || values.location.length < 2) return fail('Enter a valid display name and location.');
  if (!(disciplines as readonly string[]).includes(values.creative_discipline) || !(levels as readonly string[]).includes(values.experience_level)) return fail('Select a valid creative discipline and experience level.');
  if (values.portfolio_url) {
    try {
      const url = new URL(values.portfolio_url);
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return fail('Enter a valid HTTP or HTTPS portfolio link.');
    } catch { return fail('Enter a valid HTTP or HTTPS portfolio link.'); }
  }
  try {
    // Ignore any IDs, status, email or permissions supplied by the browser.
    const { data, error } = await profileClient().rpc('cc_save_member_profile', {
      p_application_id: member.id, p_auth_user_id: member.auth_user_id,
      p_display_name: values.display_name, p_location: values.location, p_creative_discipline: values.creative_discipline,
      p_experience_level: values.experience_level, p_phone: values.phone, p_instagram_username: values.instagram_username,
      p_portfolio_url: values.portfolio_url, p_bio: values.bio,
    });
    if (error) { console.warn('Member profile save failed:', error.code); return fail('Unable to save your profile. Please try again.'); }
    if (data !== true) return fail('Your approved membership could not be verified. Sign in again.');
    revalidatePath('/member');
    revalidatePath('/member/profile');
    return { status: 'success', message: 'Your profile has been saved.', values };
  } catch { return fail('Unable to save your profile right now. Please try again.'); }
}
