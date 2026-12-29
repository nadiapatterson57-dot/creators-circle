import Link from 'next/link';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import { getAdmin,adminDataClient } from '../../admin-auth';
import { validId,eventDate,pageNumber } from '../../../events/event-model';
import { PendingSubmit } from '../../../components/auth-form';
import { saveRegistrationSettings,updateAttendee } from './actions';
export const dynamic='force-dynamic';
export const metadata={title:'Event Attendees | Creators Circle',robots:{index:false,follow:false},referrer:'same-origin' as const};
type Event={id:string;title:string;starts_at:string;status:string;registration_enabled:boolean;capacity:number|null};
type Attendee={id:string;attendee_name:string;attendee_email:string;status:string;registered_at:string;checked_in_at:string|null};
const notices:Record<string,string>={saved:'Registration settings saved.',updated:'Attendee status updated.',capacity:'Capacity cannot be lower than the number of reserved places.',invalid:'Check your settings and try again.',unavailable:'The event or attendee status has changed. Refresh and try again.',error:'Unable to save your changes.'};
const first=(v?:string|string[])=>Array.isArray(v)?v[0]:v;
const button='rounded-full border border-[#DDE3D9] px-4 py-2 text-xs font-semibold text-[#14663B] hover:bg-[#E3F5E6]';
export default async function Attendees({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
  if(!await getAdmin())redirect('/admin?error=expired');
  const query=await searchParams, id=first(query.event)||'';
  if(!validId(id))redirect('/admin/events');
  const page=pageNumber(query.page),size=25;
  let event:Event|null=null,rows:Attendee[]=[],error=false,next=false,counts={registered:0,attended:0,cancelled:0};
  try{
    const client=adminDataClient();
    const [ev,list,...stats]=await Promise.all([
      client.from('community_events').select('id,title,starts_at,status,registration_enabled,capacity').eq('id',id).maybeSingle(),
      client.from('event_registrations').select('id,attendee_name,attendee_email,status,registered_at,checked_in_at').eq('event_id',id).order('registered_at',{ascending:false}).order('id').range((page-1)*size,page*size),
      ...(['registered','attended','cancelled'].map(status=>client.from('event_registrations').select('id',{count:'exact',head:true}).eq('event_id',id).eq('status',status)))
    ]);
    if(ev.error||!ev.data||list.error||stats.some(result=>result.error))error=true;
    else{event=ev.data as Event;const data=(list.data??[]) as Attendee[];rows=data.slice(0,size);next=data.length>size&&page<10000;counts={registered:stats[0].count??0,attended:stats[1].count??0,cancelled:stats[2].count??0};}
  }catch{error=true;}
  const notice=first(query.notice)||'', reserved=counts.registered+counts.attended;
  const href=(p:number)=>'/admin/events/attendees?event='+id+'&page='+p;
  return <div className="min-h-screen bg-[#F5F7F1] text-[#10271C]"><header className="bg-[#081D14] text-white"><div className="mx-auto flex max-w-[1320px] items-center justify-between gap-3 px-5 py-3 sm:px-8"><Link href="/admin" className="flex items-center gap-3"><Image src="/images/creators-circle-logo.webp" alt="Creators Circle" width={569} height={531} className="h-14 w-16 object-contain"/><span className="hidden font-semibold sm:inline">Creators Circle</span></Link><Link href="/admin/events" className="rounded-full border border-white/25 px-4 py-2.5 text-sm font-semibold">← Events management</Link></div></header>
    <main className="mx-auto max-w-[1320px] px-5 py-8 sm:px-8 sm:py-12">
      {error||!event?<p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-6 text-red-800">Unable to load event registration. Check the Phase 11 SQL migration or return to events.</p>:<>
      <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-semibold text-[#14663B]">Attendee management</p><h1 className="mt-2 break-words text-3xl font-semibold tracking-tight sm:text-4xl">{event.title}</h1><p className="mt-2 text-sm text-[#526657]">{eventDate(event.starts_at)} WAT · {event.status}</p></div><a href={'/admin/events/attendees/export?event='+id} className="rounded-full bg-[#14663B] px-5 py-3 text-sm font-bold text-white">Export attendee CSV</a></div>
      {Object.hasOwn(notices,notice)&&<p role="status" className="mt-5 rounded-xl bg-white p-4 text-sm font-medium">{notices[notice]}</p>}
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">{[['Reserved places',reserved],['Checked in',counts.attended],['Cancelled',counts.cancelled],['Seats remaining',event.capacity===null?'Unlimited':Math.max(0,event.capacity-reserved)]].map(([label,value])=><div key={label} className="rounded-2xl border border-[#DDE3D9] bg-white p-5"><p className="text-xs font-semibold text-[#526657]">{label}</p><p className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{value}</p></div>)}</div>
      <section className="mt-6 rounded-2xl border border-[#DDE3D9] bg-white p-6"><h2 className="text-xl font-semibold">Registration settings</h2><p className="mt-2 text-sm leading-6 text-[#526657]">Enable free internal registration for approved members. Published events accept new reservations until their start time. Closing registration does not cancel existing reservations.</p>
      <form action={saveRegistrationSettings} className="mt-5 flex flex-wrap items-end gap-4"><input type="hidden" name="event" value={id}/><label className="block flex-1 min-w-[180px] text-sm font-semibold">Internal registration<select name="enabled" defaultValue={event.registration_enabled?'yes':'no'} className="mt-2 block w-full rounded-xl border border-[#CAD7CC] px-4 py-3 text-sm"><option value="yes">Enabled</option><option value="no">Disabled</option></select></label><label className="block flex-1 min-w-[180px] text-sm font-semibold">Capacity (blank = unlimited)<input name="capacity" type="number" min="1" max="5000" defaultValue={event.capacity??''} className="mt-2 block w-full rounded-xl border border-[#CAD7CC] px-4 py-3 text-sm" placeholder="e.g. 100"/></label><PendingSubmit label="Save settings" pendingLabel="Saving…" className="rounded-full bg-[#F5B900] px-5 py-3 text-sm font-bold text-[#081D14]"/></form></section>
      <section className="mt-6 overflow-hidden rounded-2xl border border-[#DDE3D9] bg-white"><div className="p-5"><h2 className="text-xl font-semibold">Attendee records</h2><p className="mt-2 text-sm text-[#526657]">Check in registered attendees, undo a check-in or cancel an unused booking. Keep exported member information private.</p></div><div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-[#EDF2EB] text-xs text-[#526657]"><tr>{['Attendee','Registered (WAT)','Status','Attendance actions'].map(label=><th key={label} className="px-5 py-3">{label}</th>)}</tr></thead><tbody className="divide-y divide-[#DDE3D9]">{rows.map(row=><tr key={row.id}><td className="max-w-[260px] px-5 py-4"><p className="break-words font-semibold">{row.attendee_name}</p><p className="mt-1 break-all text-xs text-[#526657]">{row.attendee_email}</p></td><td className="px-5 py-4 text-xs">{eventDate(row.registered_at)}</td><td className="px-5 py-4"><span className={'rounded-full px-3 py-1 text-xs font-semibold '+(row.status==='attended'?'bg-[#DDF4E3] text-[#14663B]':row.status==='cancelled'?'bg-[#EDF0E9] text-[#526657]':'bg-[#FCECC0] text-[#745708]')}>{row.status}</span>{row.checked_in_at&&<p className="mt-2 text-xs text-[#526657]">{eventDate(row.checked_in_at)}</p>}</td><td className="px-5 py-4"><div className="flex flex-wrap gap-2">{(row.status==='registered'?['checkin','cancel']:row.status==='attended'?['undo']:[]).map(choice=><form key={choice} action={updateAttendee}><input type="hidden" name="event" value={id}/><input type="hidden" name="registration" value={row.id}/><input type="hidden" name="choice" value={choice}/><PendingSubmit label={choice==='checkin'?'Check in':choice==='undo'?'Undo check-in':'Cancel booking'} pendingLabel="Saving…" className={button}/></form>)}</div></td></tr>)}</tbody></table></div>{rows.length===0&&<p className="p-6 text-sm text-[#526657]">No attendee records on this page.</p>}{(page>1||next)&&<nav className="flex justify-center gap-4 border-t border-[#DDE3D9] p-4 text-sm">{page>1&&<Link href={href(page-1)}>Previous</Link>}<span>Page {page}</span>{next&&<Link href={href(page+1)}>Next</Link>}</nav>}</section>
      </>}
    </main></div>;
}
