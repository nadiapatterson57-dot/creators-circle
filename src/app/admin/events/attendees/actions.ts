'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { getAdmin,adminDataClient } from '../../admin-auth';
import { validId } from '../../../events/event-model';

export async function saveRegistrationSettings(form:FormData) {
  if(!await getAdmin())redirect('/admin?error=expired');
  const event=form.get('event'),raw=form.get('capacity'),enabled=form.get('enabled');
  if(typeof event!=='string'||!validId(event))redirect('/admin/events');
  const capacity=raw===''?null:typeof raw==='string'&&/^\d{1,4}$/.test(raw)?Number(raw):NaN;
  let notice='invalid';
  if((enabled==='yes'||enabled==='no')&&(capacity===null||Number.isInteger(capacity)&&capacity>=1&&capacity<=5000)){
    try{const result=await adminDataClient().rpc('cc_event_settings',{p_event_id:event,p_enabled:enabled==='yes',p_capacity:capacity});
      notice=result.error?'error':String(result.data);}catch{notice='error';}
  }
  revalidatePath('/events');revalidatePath('/member/events');revalidatePath('/admin/events/attendees');
  redirect('/admin/events/attendees?event='+event+'&notice='+encodeURIComponent(notice));
}

export async function updateAttendee(form:FormData) {
  if(!await getAdmin())redirect('/admin?error=expired');
  const event=form.get('event'),id=form.get('registration'),action=form.get('choice');
  if(typeof event!=='string'||!validId(event))redirect('/admin/events');
  let notice='invalid';
  if(typeof id==='string'&&validId(id)&&(action==='checkin'||action==='undo'||action==='cancel')){
    try{const result=await adminDataClient().rpc('cc_attendee_status',{p_event_id:event,p_registration_id:id,p_action:action});notice=result.error?'error':String(result.data);}catch{notice='error';}
  }
  revalidatePath('/member/events');revalidatePath('/admin/events/attendees');
  redirect('/admin/events/attendees?event='+event+'&notice='+encodeURIComponent(notice));
}
