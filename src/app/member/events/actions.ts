'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { getMember } from '../member-auth';
import { profileClient } from '../profile/profile-data';
import { validId } from '../../events/event-model';
import { sendEventConfirmation } from './confirmation';

export async function manageBooking(form:FormData) {
  const member=await getMember();
  if(!member)redirect('/member');
  const event=form.get('event'),choice=form.get('choice');
  if(typeof event!=='string'||!validId(event)||(choice!=='book'&&choice!=='cancel'))redirect('/member/events?notice=invalid');
  let notice='error';
  try{
    const client=profileClient();
    const result=await client.rpc(choice==='book'?'cc_book_event':'cc_cancel_event',{p_event_id:event,p_application_id:member.id,p_auth_user_id:member.auth_user_id});
    if(!result.error&&typeof result.data==='string')notice=result.data;
    if(notice==='booked'){
      // The database committed before emailing. SMTP failure never cancels a booking.
      try{
        const details=await client.from('event_registrations').select('event_title,event_starts_at,event_ends_at,event_venue').eq('event_id',event).eq('application_id',member.id).eq('auth_user_id',member.auth_user_id).eq('status','registered').single();
        if(!details.error&&details.data){
          const email=await sendEventConfirmation(member.email,member.full_name,{title:details.data.event_title,starts_at:details.data.event_starts_at,ends_at:details.data.event_ends_at,venue:details.data.event_venue});
          if(email==='sent')notice='booked_email';
          else if(email==='failed')notice='booked_no_email';
        }
      }catch{notice='booked_no_email';}
    }
  }catch{}
  revalidatePath('/member/events');
  redirect('/member/events?event='+encodeURIComponent(event)+'&notice='+encodeURIComponent(notice));
}
