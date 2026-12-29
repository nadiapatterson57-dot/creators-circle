'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { getMember } from '../member-auth';
import { profileClient } from '../profile/profile-data';
import { validId } from '../../academy/model';
export async function updateLearning(form:FormData){
  const member=await getMember();if(!member)redirect('/member');
  const course=form.get('course'),choice=form.get('choice'),lesson=form.get('lesson');
  if(typeof course!=='string'||!validId(course))redirect('/member/academy?notice=invalid');
  let notice='invalid';
  try{
    const client=profileClient();
    const identity={p_course_id:course,p_application_id:member.id,p_auth_user_id:member.auth_user_id};
    if(choice==='enroll'){
      const result=await client.rpc('cc_academy_enroll',identity);notice=result.error?'error':String(result.data);
    }else if((choice==='complete'||choice==='undo')&&typeof lesson==='string'&&validId(lesson)){
      const result=await client.rpc('cc_academy_complete',{...identity,p_lesson_id:lesson,p_completed:choice==='complete'});notice=result.error?'error':String(result.data);
    }
  }catch{notice='error';}
  revalidatePath('/member/academy');
  const raw=form.get('page'),page=typeof raw==='string'&&/^\d{1,4}$/.test(raw)&&Number(raw)>=1&&Number(raw)<=1001?raw:'1';
  redirect('/member/academy?course='+course+'&page='+page+'&notice='+encodeURIComponent(notice));
}
