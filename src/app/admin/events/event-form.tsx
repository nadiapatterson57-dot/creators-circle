'use client';
import { useActionState, useState } from 'react';
import { saveEvent } from './actions';
import { categories, formats, statuses, type EventDraft, type EventState } from '../../events/event-model';

const field = 'mt-2 block w-full min-w-0 rounded-xl border border-[#CAD7CC] bg-white px-4 py-3 text-sm font-normal text-[#10271C] outline-none focus:border-[#14663B] focus:ring-2 focus:ring-[#14663B]/20';
export default function EventForm({ id, initialValues }: {id: string; initialValues: EventDraft}) {
  const [state,action,pending] = useActionState(saveEvent,{error:'',values:initialValues} as EventState, id ? '/admin/events?edit='+id : '/admin/events');
  const [draft,setDraft] = useState(state.values);
  const update = (key: keyof EventDraft,value: string) => setDraft(previous=>({...previous,[key]:value}));
  return <form action={action} className="mt-5 space-y-5">
    <input type="hidden" name="id" value={id}/>
    {state.error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{state.error}</p>}
    <label className="block text-sm font-semibold">Event title<input className={field} name="title" required minLength={3} maxLength={120} value={draft.title} onChange={e=>update('title',e.target.value)} placeholder="e.g. Creative storytelling workshop"/></label>
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="block min-w-0 text-sm font-semibold">Category<select className={field} name="category" value={draft.category} onChange={e=>update('category',e.target.value)}>{categories.map(v=><option key={v}>{v}</option>)}</select></label>
      <label className="block min-w-0 text-sm font-semibold">Event format<select className={field} name="event_format" value={draft.event_format} onChange={e=>update('event_format',e.target.value)}>{formats.map(v=><option key={v}>{v}</option>)}</select></label>
    </div>
    <label className="block text-sm font-semibold">Venue or online platform<input className={field} name="venue" required minLength={2} maxLength={200} value={draft.venue} onChange={e=>update('venue',e.target.value)} placeholder="e.g. Ibadan, Nigeria or Zoom"/></label>
    <p className="text-xs text-[#526657]">All event times are West Africa Time (WAT, UTC+1).</p>
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="block min-w-0 text-sm font-semibold">Starts<input className={field} name="starts_at" type="datetime-local" required value={draft.starts_at} onChange={e=>update('starts_at',e.target.value)}/></label>
      <label className="block min-w-0 text-sm font-semibold">Ends<input className={field} name="ends_at" type="datetime-local" required value={draft.ends_at} onChange={e=>update('ends_at',e.target.value)}/></label>
    </div>
    <label className="block text-sm font-semibold">Event description<textarea rows={5} className={field} name="description" required minLength={10} maxLength={3000} value={draft.description} onChange={e=>update('description',e.target.value)}/></label>
    <label className="block text-sm font-semibold">External registration link (optional)<input type="url" className={field} name="registration_url" maxLength={500} value={draft.registration_url} onChange={e=>update('registration_url',e.target.value)} placeholder="https://..."/></label>
    <label className="block text-sm font-semibold">Publishing status<select className={field} name="status" value={draft.status} onChange={e=>update('status',e.target.value)}>{statuses.map(v=><option key={v} value={v}>{v==='draft'?'Draft — private':v==='published'?'Published — visible on website':'Archived — hidden from website'}</option>)}</select></label>
    <p className="text-xs leading-5 text-[#526657]">Only published events appear on the website. Keep private meeting links out of the public description and registration link.</p>
    <button type="submit" disabled={pending} className="w-full rounded-full bg-[#14663B] px-6 py-3 text-sm font-bold text-white hover:bg-[#081D14] disabled:opacity-60">{pending?'Saving…':draft.status==='published'?'Save and publish':'Save event'}</button>
  </form>;
}
