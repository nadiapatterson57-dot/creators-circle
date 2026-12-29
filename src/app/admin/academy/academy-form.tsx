'use client';
import { useActionState,useState } from 'react';
import { saveCourse,saveLesson,type CourseState,type LessonState } from './actions';
import { categories,levels,tiers,statuses,resourceTypes,type CourseValues,type LessonValues } from '../../academy/model';
const field='mt-2 block w-full min-w-0 rounded-xl border border-[#CAD7CC] bg-white px-4 py-3 text-sm font-normal text-[#10271C] outline-none focus:border-[#14663B] focus:ring-2 focus:ring-[#14663B]/20';
const button='rounded-full bg-[#14663B] px-5 py-3 text-sm font-semibold text-white hover:bg-[#081D14] disabled:opacity-60';
const statusLabel=(v:string)=>v==='draft'?'Draft (private)':v==='published'?'Published': 'Archived (hidden)';
export function CourseForm({id,initial}:{id:string;initial:CourseValues}){
  const [state,action,pending]=useActionState(saveCourse,{error:'',values:initial} as CourseState,id?'/admin/academy?course='+id:'/admin/academy');
  const [draft,setDraft]=useState(state.values);
  const set=(key:keyof CourseValues,value:string)=>setDraft(v=>({...v,[key]:value}));
  return <form action={action} className="mt-5 space-y-4"><input name="id" type="hidden" value={id}/>{state.error&&<p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{state.error}</p>}
    <label className="block text-sm font-semibold">Course title<input className={field} name="title" required minLength={3} maxLength={120} value={draft.title} onChange={e=>set('title',e.target.value)}/></label>
    <label className="block text-sm font-semibold">Course overview<textarea rows={4} className={field} name="summary" required minLength={10} maxLength={2000} value={draft.summary} onChange={e=>set('summary',e.target.value)}/></label>
    <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-semibold">Category<select className={field} name="category" value={draft.category} onChange={e=>set('category',e.target.value)}>{categories.map(v=><option key={v}>{v}</option>)}</select></label><label className="block text-sm font-semibold">Learning level<select className={field} name="level" value={draft.level} onChange={e=>set('level',e.target.value)}>{levels.map(v=><option key={v}>{v}</option>)}</select></label></div>
    <label className="block text-sm font-semibold">Instructor (optional)<input className={field} name="instructor" maxLength={120} value={draft.instructor} onChange={e=>set('instructor',e.target.value)}/></label>
    <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-semibold">Access<select className={field} name="access_tier" value={draft.access_tier} onChange={e=>set('access_tier',e.target.value)}>{tiers.map(v=><option key={v} value={v}>{v==='free'?'Free for members':'Premium (coming soon)'}</option>)}</select></label><label className="block text-sm font-semibold">Status<select className={field} name="status" value={draft.status} onChange={e=>set('status',e.target.value)}>{statuses.map(v=><option key={v} value={v}>{statusLabel(v)}</option>)}</select></label></div>
    <p className="text-xs leading-5 text-[#526657]">Premium courses can be listed, but enrolment and lesson access remain disabled. Publish at least one lesson before inviting members to enrol.</p><button className={button} disabled={pending} type="submit">{pending?'Saving…':'Save course'}</button>
  </form>;
}
export function LessonForm({course,id,initial}:{course:string;id:string;initial:LessonValues}){
  const [state,action,pending]=useActionState(saveLesson,{error:'',values:initial} as LessonState,'/admin/academy?course='+course+(id?'&lesson='+id:''));
  const [draft,setDraft]=useState(state.values);const set=(key:keyof LessonValues,value:string)=>setDraft(v=>({...v,[key]:value}));
  return <form action={action} className="mt-5 space-y-4"><input name="course" type="hidden" value={course}/><input name="id" type="hidden" value={id}/>{state.error&&<p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{state.error}</p>}
    <label className="block text-sm font-semibold">Lesson title<input className={field} name="title" required minLength={3} maxLength={120} value={draft.title} onChange={e=>set('title',e.target.value)}/></label>
    <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-semibold">Lesson order<input className={field} name="position" required type="number" min="1" max="10000" value={draft.position} onChange={e=>set('position',e.target.value)}/></label><label className="block text-sm font-semibold">Status<select className={field} name="status" value={draft.status} onChange={e=>set('status',e.target.value)}>{statuses.map(v=><option key={v} value={v}>{statusLabel(v)}</option>)}</select></label></div>
    <label className="block text-sm font-semibold">Lesson content<textarea rows={8} className={field} name="body" required minLength={10} maxLength={10000} value={draft.body} onChange={e=>set('body',e.target.value)}/></label>
    <label className="block text-sm font-semibold">Learning resource<select className={field} name="resource_type" value={draft.resource_type} onChange={e=>setDraft(v=>({...v,resource_type:e.target.value,resource_url:e.target.value==='Text only'?'':v.resource_url}))}>{resourceTypes.map(v=><option key={v}>{v}</option>)}</select></label>
    {draft.resource_type!=='Text only'&&<label className="block text-sm font-semibold">Resource link<input className={field} name="resource_url" required type="url" maxLength={500} placeholder="https://..." value={draft.resource_url} onChange={e=>set('resource_url',e.target.value)}/></label>}
    <p className="text-xs leading-5 text-[#526657]">The academy links to externally hosted videos, PDFs or articles. Only add resources you are allowed to share; do not include private credentials or restricted links.</p><button className={button} disabled={pending} type="submit">{pending?'Saving…':'Save lesson'}</button>
  </form>;
}
