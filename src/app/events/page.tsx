import Image from 'next/image';
import Link from 'next/link';
import { createClient } from '@supabase/supabase-js';
import { eventDate, safeRegistration, pageNumber, type EventRecord } from './event-model';
export const dynamic = 'force-dynamic';
export const metadata = {title:'Events & Programmes | Creators Circle',description:'Explore Creators Circle workshops, meetups, conferences and community programmes.'};
const SIZE=12;
function EventCard({event,past,now}:{event:EventRecord & {registration_enabled:boolean};past:boolean;now:string}){
  const start=new Date(event.starts_at);
  const month=new Intl.DateTimeFormat('en-NG',{month:'short',timeZone:'Africa/Lagos'}).format(start);
  const day=new Intl.DateTimeFormat('en-NG',{day:'2-digit',timeZone:'Africa/Lagos'}).format(start);
  const link=safeRegistration(event.registration_url);
  return <article className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#DDE3D9] bg-white">
    <div className="flex items-center justify-between gap-4 bg-[#103D28] px-6 py-5 text-white"><div className="rounded-xl bg-[#F5B900] px-4 py-2 text-center text-[#081D14]"><p className="text-3xl font-bold leading-none">{day}</p><p className="mt-1 text-xs font-bold uppercase">{month}</p></div><div className="text-right"><p className="text-sm font-semibold">{event.category}</p><p className="mt-1 text-xs text-[#B9CCC0]">{event.event_format}</p></div></div>
    <div className="flex flex-1 flex-col p-6"><span className="w-fit rounded-full bg-[#E3F5E6] px-3 py-1 text-xs font-semibold text-[#14663B]">{past?'Past event':new Date(event.starts_at).getTime()<=new Date(now).getTime()?'Happening now':'Upcoming'}</span><h2 className="mt-4 break-words text-2xl font-semibold tracking-tight">{event.title}</h2><p className="mt-3 text-sm font-medium leading-6 text-[#526657]">{eventDate(event.starts_at)} WAT<br/>Ends {eventDate(event.ends_at)} WAT</p><p className="mt-2 break-words text-sm font-semibold">{event.venue}</p><p className="mt-4 flex-1 whitespace-pre-wrap break-words text-sm leading-7 text-[#526657]">{event.description}</p>{!past&&(event.registration_enabled ? (Date.parse(event.starts_at)>Date.parse(now) ? <Link href={"/member/events?event="+event.id} className="mt-6 w-fit rounded-full bg-[#F5B900] px-5 py-3 text-sm font-bold text-[#081D14] hover:bg-[#FFD34D]">Register as a member →</Link> : <p className="mt-5 text-sm font-medium text-[#526657]">Internal registration closed.</p>) : link?<a href={link} target="_blank" rel="noopener noreferrer" className="mt-6 w-fit rounded-full bg-[#F5B900] px-5 py-3 text-sm font-bold text-[#081D14] hover:bg-[#FFD34D]">Registration details ↗</a>:<p className="mt-5 text-sm font-medium text-[#526657]">Follow our official Instagram for registration updates.</p>)}</div>
  </article>;
}
export default async function Events({searchParams}:{searchParams:Promise<{view?:string|string[];page?:string|string[]}>}){
  const query=await searchParams;
  const past=(Array.isArray(query.view)?query.view[0]:query.view)==='past';
  const page=pageNumber(query.page);
  const now=new Date().toISOString();
  let events:(EventRecord & {registration_enabled:boolean})[]=[],error=false,hasNext=false;
  try{
    const url=process.env.SUPABASE_URL?.trim(),key=process.env.SUPABASE_SECRET_KEY?.trim();
    if(!url||!key)throw new Error('Events not configured');
    const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
    const base=client.from('community_events').select('id,title,category,event_format,venue,description,starts_at,ends_at,registration_url,status,registration_enabled').eq('status','published');
    const result=await (past?base.lt('ends_at',now):base.gte('ends_at',now)).order('starts_at',{ascending:!past}).order('id').range((page-1)*SIZE,page*SIZE);
    if(result.error)error=true;else{const rows=(result.data??[]) as (EventRecord & {registration_enabled:boolean})[];events=rows.slice(0,SIZE);hasNext=rows.length>SIZE&&page<10000;}
  }catch{error=true;}
  const href=(p:number)=>'/events?view='+(past?'past':'upcoming')+'&page='+p;
  return <div className="min-h-screen bg-[#F5F7F1] text-[#10271C]">
    <header className="bg-[#081D14] text-white"><div className="mx-auto flex max-w-[1280px] items-center justify-between gap-4 px-5 py-3 sm:px-8"><Link href="/" className="flex items-center gap-3"><Image src="/images/creators-circle-logo.webp" alt="Creators Circle" width={569} height={531} className="h-16 w-[69px] object-contain"/><span className="hidden font-semibold sm:inline">Creators Circle</span></Link><div className="flex items-center gap-3"><Link href="/" className="text-sm font-semibold text-white">Home</Link><Link href="/join" className="rounded-full bg-[#F5B900] px-4 py-2.5 text-sm font-bold text-[#081D14]">Join the Circle</Link></div></div></header>
    <main className="mx-auto max-w-[1280px] px-5 py-8 sm:px-8 sm:py-12"><section className="relative overflow-hidden rounded-3xl bg-[#081D14] p-8 text-white sm:p-12"><div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full border-[54px] border-[#0BB457]/20"/><div className="relative"><h1 className="text-4xl font-semibold tracking-[-0.05em] sm:text-6xl">Meet. Learn. <span className="text-[#F5B900]">Create.</span></h1><p className="mt-5 max-w-[650px] text-base leading-7 text-[#B9CCC0]">Discover workshops, gatherings and programmes that bring the Creators Circle community together.</p></div></section>
      <nav aria-label="Event filters" className="mt-7 flex flex-wrap gap-3"><Link href="/events" aria-current={!past?'page':undefined} className={'rounded-full px-5 py-3 text-sm font-semibold '+(!past?'bg-[#14663B] text-white':'border border-[#DDE3D9] bg-white')}>Upcoming events</Link><Link href="/events?view=past" aria-current={past?'page':undefined} className={'rounded-full px-5 py-3 text-sm font-semibold '+(past?'bg-[#14663B] text-white':'border border-[#DDE3D9] bg-white')}>Past events</Link></nav>
      {error?<p role="alert" className="mt-6 rounded-2xl bg-white p-6 text-sm text-[#526657]">Events are temporarily unavailable. Please check our official Instagram for updates.</p>:events.length===0?<div className="mt-6 rounded-2xl border border-[#DDE3D9] bg-white p-9 text-center"><h2 className="text-xl font-semibold">{past?'No published past events on this page':'No upcoming events on this page'}</h2><p className="mt-3 text-sm text-[#526657]">{past?'See the homepage for our previous event announcement.':'New events will appear here once announced.'}</p><a href="https://www.instagram.com/thecreatorscircleofficial/" target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex rounded-full border border-[#14663B] px-5 py-3 text-sm font-semibold text-[#14663B]">Official Instagram</a></div>:<div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">{events.map(event=><EventCard key={event.id} event={event} past={past} now={now}/>)}</div>}
      {!error&&(page>1||hasNext)&&<nav aria-label="Event pages" className="mt-6 flex flex-wrap items-center justify-center gap-4 text-sm">{page>1&&<Link href={href(page-1)} className="font-semibold text-[#14663B]">Previous</Link>}<span>Page {page}</span>{hasNext&&<Link href={href(page+1)} className="font-semibold text-[#14663B]">Next</Link>}</nav>}
    </main><footer className="border-t border-[#DDE3D9] p-6 text-center text-sm text-[#526657]">Creators Circle — Create. Connect. Grow.</footer>
  </div>;
}
