'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { getAdmin, adminDataClient } from './admin-auth';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type LifecycleResult = { code: string; uid?: string | null; auth_exists?: boolean; avatar_bucket?: boolean };

export async function manageMember(form: FormData) {
  const admin = await getAdmin();
  if (!admin) redirect('/admin?error=expired');
  const id = form.get('id'), choice = form.get('choice'), confirm = form.get('confirmation');
  let result = 'invalid_state';
  if (typeof id === 'string' && uuid.test(id) && typeof choice === 'string' && ['deactivate','reactivate','delete'].includes(choice)) {
    try {
      const client = adminDataClient();
      const confirmation = typeof confirm === 'string' ? confirm.trim().slice(0,254) : '';
      const call = async (step: string) => {
        const {data,error} = await client.rpc('cc_manage_member_lifecycle', {p_application_id:id,p_admin_id:admin.id,p_choice:step,p_confirmation:confirmation});
        if (error || !data || typeof data !== 'object') throw new Error('Lifecycle database request failed');
        return data as LifecycleResult;
      };
      if (choice !== 'delete') {
        result = (await call(choice)).code;
      } else {
        const state = await call('begin_delete');
        result = state.code;
        if (state.code === 'ready') {
          // Once deletion starts, the member remains deactivated until it completes.
          // A retry obtains the same durable Auth ID even if Auth has already been removed.
          result = 'delete_retry';
          if (state.uid) {
            if (!uuid.test(state.uid) || state.uid.toLowerCase() === admin.id.toLowerCase()) throw new Error('Protected identity');
            if (state.avatar_bucket) {
              const {error} = await client.storage.from('cc-member-avatars').remove([state.uid+'/'+id+'/avatar.webp']);
              if (error) throw new Error('Avatar cleanup failed');
            }
            if (state.auth_exists) {
              const {error} = await client.auth.admin.deleteUser(state.uid, false);
              if (error) throw new Error('Auth deletion failed');
            }
          }
          result = (await call('finish_delete')).code;
        }
      }
    } catch {
      result = choice === 'delete' ? 'delete_retry' : 'lifecycle_failed';
    }
  }
  revalidatePath('/admin');
  revalidatePath('/member');
  const raw = form.get('filter');
  const filter = typeof raw === 'string' && ['all','pending','approved','linked','declined','deactivated'].includes(raw) ? raw : 'all';
  const q = typeof form.get('q') === 'string' ? String(form.get('q')).slice(0,80) : '';
  const params = new URLSearchParams({status:result==='deactivated'||result==='deleted'?'deactivated':result==='reactivated'?'approved':filter,result});
  if (q) params.set('q',q);
  redirect('/admin?'+params.toString());
}
