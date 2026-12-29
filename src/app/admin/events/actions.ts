'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { getAdmin, adminDataClient } from '../admin-auth';
import { readEventForm, validId, type EventState } from '../../events/event-model';

export async function saveEvent(_previous: EventState, form: FormData): Promise<EventState> {
  const admin = await getAdmin();
  if (!admin) redirect('/admin?error=expired');
  const {values,error,record} = readEventForm(form);
  const rawId = form.get('id');
  const id = typeof rawId === 'string' ? rawId : '';
  if (rawId !== null && typeof rawId !== 'string') return {values,error:'Invalid event identifier.'};
  if (id && !validId(id)) return {values,error:'Invalid event identifier.'};
  if (!record) return {values,error};
  let savedId = "";
  try {
    const client = adminDataClient();
    const payload = {...record,updated_at:new Date().toISOString()};
    const result = id ? await client.from('community_events').update(payload).eq('id',id).select('id').maybeSingle()
      : await client.from('community_events').insert(payload).select('id').single();
    if (result.error || !result.data) return {values,error:'Unable to save the event. Verify the events migration and try again.'};
    savedId = result.data.id;
  } catch { return {values,error:'The events service is unavailable. Please try again.'}; }
  revalidatePath('/admin/events');
  revalidatePath('/events');
  redirect('/admin/events?notice=' + (id ? 'updated' : 'created') + '&edit=' + encodeURIComponent(savedId));
}
