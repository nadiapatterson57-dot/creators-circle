'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { getAdmin,adminDataClient } from '../admin-auth';
import { readCourse,readLesson,validId,type CourseValues,type LessonValues } from '../../academy/model';
export type CourseState={error:string;values:CourseValues};
export type LessonState={error:string;values:LessonValues};
function idFrom(form:FormData,key:string){const value=form.get(key);return typeof value==='string'?value:null;}

export async function saveCourse(_previous:CourseState,form:FormData):Promise<CourseState>{
  if(!await getAdmin())redirect('/admin?error=expired');
  const id=idFrom(form,'id'),{values,error,record}=readCourse(form);
  if(id===null||id&&!validId(id))return {values,error:'Invalid course identifier.'};
  if(!record)return {values,error};
  let saved='';
  try{
    const client=adminDataClient(),payload={...record,updated_at:new Date().toISOString()};
    const result=id?await client.from('academy_courses').update(payload).eq('id',id).select('id').maybeSingle():await client.from('academy_courses').insert(payload).select('id').single();
    if(result.error||!result.data)return {values,error:'Unable to save course. Verify the academy SQL migration.'};
    saved=result.data.id;
  }catch{return {values,error:'Course service is unavailable. Try again.'};}
  revalidatePath('/admin/academy');revalidatePath('/member/academy');
  redirect('/admin/academy?course='+encodeURIComponent(saved)+'&notice=course');
}

export async function saveLesson(_previous:LessonState,form:FormData):Promise<LessonState>{
  if(!await getAdmin())redirect('/admin?error=expired');
  const course=idFrom(form,'course'),id=idFrom(form,'id'),{values,error,record}=readLesson(form);
  if(!course||!validId(course)||id===null||id&&!validId(id))return {values,error:'Invalid course or lesson identifier.'};
  if(!record)return {values,error};
  let saved='';
  try{
    const client=adminDataClient(),payload={...record,updated_at:new Date().toISOString()};
    const result=id?await client.from('academy_lessons').update(payload).eq('course_id',course).eq('id',id).select('id').maybeSingle():await client.from('academy_lessons').insert({...payload,course_id:course}).select('id').single();
    if(result.error||!result.data)return {values,error:'Unable to save lesson. Verify the selected course and try again.'};
    saved=result.data.id;
  }catch{return {values,error:'Lesson service is unavailable. Try again.'};}
  revalidatePath('/admin/academy');revalidatePath('/member/academy');
  redirect('/admin/academy?course='+encodeURIComponent(course)+'&lesson='+encodeURIComponent(saved)+'&notice=lesson');
}
