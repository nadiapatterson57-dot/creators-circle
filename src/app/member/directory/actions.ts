'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getMember } from '../member-auth';
import { profileClient } from '../profile/profile-data';

export async function changeDirectoryVisibility(formData: FormData) {
  const member = await getMember();
  if (!member) redirect('/member');
  const choice = formData.get('visibility');
  if (choice !== 'show' && choice !== 'hide') redirect('/member/directory?notice=error');
  let result = 'error';
  try {
    const { data, error } = await profileClient().rpc('cc_set_directory_visibility', {
      p_application_id: member.id,
      p_auth_user_id: member.auth_user_id,
      p_visible: choice === 'show',
    });
    if (!error && data === true) result = choice === 'show' ? 'shown' : 'hidden';
    else if (!error && data === false) result = 'profile';
  } catch { /* No sensitive data in browser errors. */ }
  revalidatePath('/member/directory');
  redirect('/member/directory?notice=' + result);
}
