import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getAdmin, adminDataClient } from '../admin-auth';
import { EVENT_FIELDS, eventDate, emptyEvent, toDraft, pageNumber, validId, type EventRecord } from '../../events/event-model';
import EventForm from './event-form';

export const dynamic = 'force-dynamic';
export const metadata = {title:'Events Administration | Creators Circle',robots:{index:false,follow:false},referrer:'same-origin' as const};
const first = (v?:string|string[])=>Array.isArray(v)?v[0]:v;
const SIZE=12;
export default async function AdminEvents({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  if (!await getAdmin()) redirect('/admin?error=expired');
  const query=await searchParams;
  const editId=first(query.edit)??'';
  const page=pageNumber(query.page);
  let items:EventRecord[] = [], editing:EventRecord|null=null, loadError=false, editError=false, hasNext=false;
  try {
    const client=adminDataClient();
    const list=await client.from('community_events').select(EVENT_FIELDS).order('updated_at',{ascending:false}).order('id').range((page-1)*SIZE,page*SIZE);
    if(list.error) loadError=true; else {const rows=(list.data??[]) as EventRecord[];items=rows.slice(0,SIZE);hasNext=rows.length>SIZE && page<10000;}
    if(editId){if(!validId(editId)) editError=true; else {const result=await client.from('community_events').select(EVENT_FIELDS).eq('id',editId).maybeSingle();if(result.error||!result.data)editError=true;else editing=result.data as EventRecord;}}
  } catch {loadError=true;editError=Boolean(editId);}
  const notice=first(query.notice);
  const href=(p:number)=>'/admin/events?page='+p+(editing?'&edit='+encodeURIComponent(editing.id):'');
  return <div className="min-h-screen bg-[#F5F7F1] text-[#10271C]">
    <header className="bg-[#081D14] text-white"><div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-8"><Link href="/admin" className="flex items-center gap-3"><Image src="/images/creators-circle-logo.webp" alt="Creators Circle" width={569} height={531} className="h-14 w-16 object-contain"/><span className="hidden font-semibold sm:inline">Creators Circle</span></Link><div className="flex flex-wrap gap-2"><Link href="/admin" className="rounded-full border border-white/25 px-4 py-2.5 text-sm font-semibold">← Administration</Link><Link href="/events" className="rounded-full bg-[#F5B900] px-4 py-2.5 text-sm font-bold text-[#081D14]">Public events</Link></div></div></header>
    <main className="mx-auto max-w-[1320px] px-5 py-8 sm:px-8 sm:py-12">
      <h1 className="text-4xl font-semibold tracking-[-0.05em] sm:text-5xl">Events management</h1><p className="mt-3 text-sm leading-6 text-[#526657]">Plan community events, save private drafts and publish them when ready.</p>
      {(notice==='created'||notice==='updated')&&<p role="status" className="mt-5 rounded-xl bg-[#DDF4E3] p-4 text-sm font-semibold text-[#14663B]">Event {notice==='created'?'created':'updated'} successfully.</p>}
      {loadError&&<p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">Unable to load events. Run the events SQL migration and refresh.</p>}
      <div className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
        <section className="rounded-2xl border border-[#DDE3D9] bg-white p-5 sm:p-7"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">{editing?'Edit event':'Create an event'}</h2>{editId&&<Link href="/admin/events" className="text-sm font-semibold text-[#14663B] underline">Create new</Link>}</div>
          {editError?<p role="alert" className="mt-4 text-sm text-red-800">This event could not be opened. Return to the list and select an event.</p>:loadError?<p className="mt-4 text-sm text-[#526657]">The form will be available when the events service is connected.</p>:<EventForm key={editing?.id??'new'} id={editing?.id??''} initialValues={editing?toDraft(editing):emptyEvent}/>}
        </section>
        <section className="rounded-2xl border border-[#DDE3D9] bg-white p-5 sm:p-7"><h2 className="text-xl font-semibold">Your events</h2>
          {!loadError&&items.length===0&&<p className="mt-5 rounded-xl bg-[#F5F7F1] p-4 text-sm text-[#526657]">No events on this page. Create your first event using the form.</p>}
          <div className="mt-5 space-y-3">{items.map(event=><article key={event.id} className="rounded-xl border border-[#DDE3D9] p-4"><div className="flex flex-wrap items-center justify-between gap-2"><span className={'rounded-full px-3 py-1 text-xs font-semibold '+(event.status==='published'?'bg-[#DDF4E3] text-[#14663B]':event.status==='draft'?'bg-[#FCECC0] text-[#745708]':'bg-[#EDF0E9] text-[#526657]')}>{event.status}</span><span className="text-xs text-[#526657]">{event.category}</span></div><h3 className="mt-3 break-words font-semibold">{event.title}</h3><p className="mt-2 break-words text-sm text-[#526657]">{eventDate(event.starts_at)} WAT · {event.venue}</p><Link href={'/admin/events?edit='+event.id+'&page='+page} className="mt-4 inline-flex rounded-full border border-[#187C49] px-4 py-2 text-sm font-semibold text-[#14663B]">Edit / manage status</Link><Link href={"/admin/events/attendees?event="+event.id} className="ml-2 mt-4 inline-flex rounded-full bg-[#14663B] px-4 py-2 text-sm font-semibold text-white">Registration &amp; attendees</Link></article>)}</div>
          {(page>1||hasNext)&&<nav aria-label="Event pages" className="mt-6 flex flex-wrap items-center justify-center gap-3 text-sm">{page>1&&<Link href={href(page-1)} className="font-semibold text-[#14663B]">Previous</Link>}<span>Page {page}</span>{hasNext&&<Link href={href(page+1)} className="font-semibold text-[#14663B]">Next</Link>}</nav>}
        </section>
      </div>
    </main>
  </div>;
}
