'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { getAdmin, adminDataClient } from './admin-auth';

export async function removeApplication(form: FormData) {
  const admin = await getAdmin();
  if (!admin) redirect('/admin?error=expired');
  const id = form.get('id');
  const mode = form.get('mode');
  const email = form.get('confirmation');
  if (typeof id !== 'string' || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)
      || (mode !== 'self' && mode !== 'declined') || typeof email !== 'string'
      || !email.trim() || email.length > 254 || form.get('ack') !== 'yes') {
    redirect('/admin?result=remove_blocked');
  }
  let result = 'remove_error';
  try {
    const client = adminDataClient();
    const { data, error } = await client.rpc('cc_remove_membership_only', {
      p_id: id, p_actor: admin.id, p_mode: mode, p_email: email.trim()
    });
    if (!error) {
      if (data === 'removed') result = 'record_removed';
      if (data === 'blocked') result = 'remove_blocked';
      if (data === 'removed_photo_pending' && mode === 'self') {
        result = 'photo_pending';
        const photo = await client.storage.from('cc-member-avatars')
          .remove([admin.id + '/' + id + '/avatar.webp']);
        if (!photo.error) result = 'record_removed';
      }
    }
  } catch {
    // Preserve a cleanup warning if the database transaction already succeeded.
  }
  for (const path of ['/admin','/member','/member/card','/directory','/verify']) revalidatePath(path);
  redirect('/admin?result=' + result);
}
