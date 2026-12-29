import 'server-only';
import Image from 'next/image';
import Link from 'next/link';
import { createClient } from '@supabase/supabase-js';
import { ArrowDownRight,ArrowRight,ArrowUpRight,CalendarDays,Camera,Code2,Mic2,Palette,Users,BookOpen,Music,Briefcase } from 'lucide-react';
import HomeNav from './home-nav';

export const dynamic='force-dynamic';
export const metadata={title:'Creators Circle | Create. Connect. Grow.',description:'A Christian creative community bringing together creators in design, media, content, technology and the arts. Discover events, learning resources and meaningful connections.'};
const instagram='https://www.instagram.com/thecreatorscircleofficial/';
const eventPost='https://www.instagram.com/thecreatorscircleofficial/p/Df9O3_2DGlk/';
const focus='focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E9B800]';
const gold='inline-flex items-center justify-center gap-2 rounded-full bg-[#F5B900] px-6 py-3.5 text-sm font-bold text-[#081D14] transition hover:bg-[#FFD34D] '+focus;
const ink='inline-flex items-center justify-center gap-2 rounded-full bg-[#081D14] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-[#14663B] '+focus;
const light='inline-flex items-center justify-center gap-2 rounded-full border border-[#AFC8B4] px-6 py-3.5 text-sm font-semibold text-[#14663B] transition hover:bg-[#E4F2E7] '+focus;
const label='text-xs font-bold uppercase tracking-[0.16em] text-[#14663B]';
const heading='text-[clamp(2.25rem,4.5vw,3.75rem)] font-semibold leading-[1.06] tracking-[-0.055em]';
const disciplines=[
  {name:'Design',icon:Palette,text:'Visual identity, illustration and digital experiences.'},
  {name:'Media',icon:Camera,text:'Photography, filmmaking and production.'},
  {name:'Content creation',icon:Mic2,text:'Writing, storytelling and digital communication.'},
  {name:'Technology',icon:Code2,text:'Web development, product and digital innovation.'},
  {name:'Music & arts',icon:Music,text:'Creative expression through performance and the arts.'},
  {name:'Creative business',icon:Briefcase,text:'Entrepreneurship, strategy and sustainable growth.'}
];
const pathways=[
  {title:'Discover your people',description:'Explore the members-only Creator Directory and connect with creatives who have chosen to share their profiles.',icon:Users,href:'/member/directory',action:'Explore directory'},
  {title:'Develop your craft',description:'Access Creative Academy courses, practical lessons and curated resources. Learn at your own pace.',icon:BookOpen,href:'/member/academy',action:'Explore the Academy'},
  {title:'Show up and connect',description:'Find workshops, meetups and community programmes. Reserve your place at eligible events.',icon:CalendarDays,href:'/events',action:'Explore events'}
];
type PublicEvent={id:string;title:string;category:string;event_format:string;venue:string;description:string;starts_at:string;ends_at:string;registration_enabled:boolean};
async function upcomingEvents():Promise<{events:PublicEvent[];unavailable:boolean}>{
  try{
    const url=process.env.SUPABASE_URL?.trim(),key=process.env.SUPABASE_SECRET_KEY?.trim();
    if(!url||!key)return {events:[],unavailable:true};
    const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
    const result=await client.from('community_events').select('id,title,category,event_format,venue,description,starts_at,ends_at,registration_enabled').eq('status','published').gte('starts_at',new Date().toISOString()).order('starts_at').order('id').limit(3);
    if(result.error)return {events:[],unavailable:true};
    return {events:(result.data??[]) as PublicEvent[],unavailable:false};
  }catch{return {events:[],unavailable:true};}
}
const eventTime=(date:string)=>new Intl.DateTimeFormat('en-NG',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Lagos'}).format(new Date(date));
function EventCard({event}:{event:PublicEvent}){
  const date=new Date(event.starts_at);
  const day=new Intl.DateTimeFormat('en-NG',{day:'2-digit',timeZone:'Africa/Lagos'}).format(date);
  const month=new Intl.DateTimeFormat('en-NG',{month:'short',timeZone:'Africa/Lagos'}).format(date);
  return <article className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#D9E3D9] bg-white">
    <div className="flex items-center justify-between gap-4 bg-[#103D28] p-5 text-white"><div className="min-w-[66px] rounded-xl bg-[#F5B900] px-3 py-2 text-center text-[#081D14]"><p className="text-3xl font-bold leading-none">{day}</p><p className="mt-1 text-xs font-bold uppercase">{month}</p></div><div className="text-right"><p className="text-sm font-semibold">{event.category}</p><p className="mt-1 text-xs text-[#C2DAC9]">{event.event_format}</p></div></div>
    <div className="flex flex-1 flex-col p-6"><h3 className="break-words text-xl font-semibold tracking-tight">{event.title}</h3><p className="mt-3 break-words text-sm font-medium text-[#526657]">{eventTime(event.starts_at)} WAT</p><p className="mt-1 break-words text-sm text-[#526657]">{event.venue}</p><p className="mt-4 line-clamp-3 flex-1 whitespace-pre-wrap break-words text-sm leading-6 text-[#45594B]">{event.description}</p><Link href={event.registration_enabled?'/member/events?event='+event.id:'/events'} className={light+' mt-6 self-start'}>{event.registration_enabled?'Member registration':'Event details'} <ArrowUpRight size={16} aria-hidden="true"/></Link></div>
  </article>;
}
export default async function Home(){
  const {events,unavailable}=await upcomingEvents();
  return <div className="min-h-screen bg-[#F8F7F2] text-[#10271C] selection:bg-[#F5B900] selection:text-[#081D14]">
    <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-white focus:p-3 focus:text-black">Skip to content</a>
    <HomeNav/>
    <main id="main">
      <section id="home" className="scroll-mt-24 px-4 pt-4 sm:px-8 sm:pt-6 lg:px-12">
        <div className="mx-auto grid max-w-[1400px] overflow-hidden rounded-[28px] bg-[#081D14] text-white lg:min-h-[590px] lg:grid-cols-[0.95fr_1.05fr]">
          <div className="flex min-w-0 flex-col justify-center px-6 py-12 sm:px-10 sm:py-16 lg:px-14 xl:px-16">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.17em] text-[#D0E4D4]"><span className="h-2 w-2 rounded-full bg-[#0BB457]"/>A Christian creative community</p>
            <h1 className="mt-6 max-w-[700px] text-[clamp(3rem,5.8vw,6rem)] font-semibold leading-[0.98] tracking-[-0.067em]">Where faith meets <span className="text-[#F5B900]">creativity.</span></h1>
            <p className="mt-6 max-w-[480px] text-base leading-8 text-[#C2D4C7] sm:text-lg">Find your people, sharpen your craft and create with purpose. We bring Kingdom creatives together to learn, connect and make a meaningful impact.</p>
            <div className="mt-8 flex flex-wrap gap-3"><Link href="/join" className={gold}>Join the Circle <ArrowUpRight size={18} aria-hidden="true"/></Link><Link href="#about" className={'inline-flex items-center gap-2 rounded-full border border-white/30 px-6 py-3.5 text-sm font-semibold text-white hover:bg-white/10 '+focus}>Discover our story <ArrowDownRight size={16} aria-hidden="true"/></Link></div>
            <p className="mt-6 text-sm text-[#C2D4C7]">Already a member? <Link href="/member" className={'font-semibold text-[#F5B900] underline underline-offset-4 '+focus}>Sign in to your dashboard</Link></p>
          </div>
          <div className="relative min-h-[330px] overflow-hidden bg-[#244432] lg:min-h-full">
            <Image src="/images/creators-circle-hero.png" alt="Illustrative photograph of African creative professionals collaborating in a studio" fill unoptimized preload sizes="(max-width: 1023px) 100vw, 52vw" className="object-cover object-center"/>
            <div className="absolute inset-0 bg-gradient-to-t from-[#081D14]/90 via-transparent to-transparent"/>
            <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-4 p-6 sm:p-9"><p className="max-w-[260px] text-xl font-semibold tracking-tight text-white">Different gifts.<br/>One shared purpose.</p><span className="rounded-full border border-white/30 bg-[#081D14]/80 px-4 py-2 text-xs font-semibold text-[#F5B900]">Create. Connect. Grow.</span></div>
          </div>
        </div>
      </section>
      <section id="about" className="scroll-mt-24 px-5 py-20 sm:px-8 lg:px-12 lg:py-24">
        <div className="mx-auto grid max-w-[1304px] gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-center lg:gap-20">
          <div><p className={label}>About Creators Circle</p><h2 className={heading+' mt-4 max-w-[520px]'}>Your gift has a greater purpose.</h2><div className="mt-6 h-1 w-16 rounded-full bg-[#F5B900]"/></div>
          <div><p className="text-xl leading-8 text-[#314B3B] sm:text-2xl sm:leading-9">We are a Christian community for creatives who believe their skills can serve a greater purpose.</p><p className="mt-5 max-w-[650px] text-base leading-8 text-[#526657]">From emerging talent to experienced professionals, Creators Circle brings faith, creativity and practical growth together. We create room for meaningful connections, learning and collaboration across disciplines.</p><a href="#community" className={'mt-6 inline-flex items-center gap-2 text-sm font-bold text-[#14663B] hover:underline '+focus}>Find your creative discipline <ArrowRight size={18} aria-hidden="true"/></a></div>
        </div>
      </section>
      <section id="resources" className="scroll-mt-24 border-y border-[#DCE6DC] bg-[#EAF2E9] px-5 py-16 sm:px-8 lg:px-12 lg:py-24">
        <div className="mx-auto max-w-[1304px]"><div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><p className={label}>Member experience</p><h2 className={heading+' mt-4'}>The Circle, in action.</h2></div><p className="max-w-[340px] text-base leading-7 text-[#526657]">Practical ways to learn, meet other creatives and take the next step in your journey.</p></div>
          <div className="grid gap-4 md:grid-cols-3">{pathways.map(({title,description,icon:Icon,href,action},i)=><article key={title} className={'flex min-w-0 flex-col rounded-2xl p-7 transition sm:p-8 '+(i===1?'bg-[#103D28] text-white':'border border-[#D9E3D9] bg-white text-[#10271C]')}><div className={'flex h-12 w-12 items-center justify-center rounded-xl '+(i===1?'bg-[#F5B900] text-[#081D14]':'bg-[#E4F2E7] text-[#14663B]')}><Icon size={24} strokeWidth={1.8} aria-hidden="true"/></div><h3 className="mt-6 text-2xl font-semibold tracking-tight">{title}</h3><p className={'mt-3 flex-1 text-sm leading-7 '+(i===1?'text-[#D1E4D5]':'text-[#526657]')}>{description}</p><Link href={href} className={'mt-7 inline-flex items-center gap-2 text-sm font-bold hover:underline '+(i===1?'text-[#F5B900]':'text-[#14663B]')+' '+focus}>{action} <ArrowUpRight size={17} aria-hidden="true"/></Link></article>)}</div>
          <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-[#526657]"><span>Mentorship <span className="ml-1 rounded-full bg-[#FCECC0] px-2 py-1 text-xs font-semibold text-[#745708]">Developing</span></span><span>Creative opportunities <span className="ml-1 rounded-full bg-[#FCECC0] px-2 py-1 text-xs font-semibold text-[#745708]">Developing</span></span></div>
        </div>
      </section>
      <section id="community" className="scroll-mt-24 px-5 py-16 sm:px-8 lg:px-12 lg:py-24">
        <div className="mx-auto max-w-[1304px]"><div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><p className={label}>Our community</p><h2 className={heading+' mt-4'}>A place for every creative.</h2></div><p className="max-w-[340px] text-base leading-7 text-[#526657]">Whatever your discipline, there is room to connect, exchange ideas and grow.</p></div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{disciplines.map(({name,icon:Icon,text})=><article key={name} className="flex min-w-0 gap-4 rounded-2xl border border-[#DCE6DC] bg-white p-5 sm:p-6"><div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#EDF4EA] text-[#14663B]"><Icon size={23} strokeWidth={1.8} aria-hidden="true"/></div><div><h3 className="text-lg font-semibold tracking-tight">{name}</h3><p className="mt-2 text-sm leading-6 text-[#526657]">{text}</p></div></article>)}</div>
        </div>
      </section>
      <section id="events" className="scroll-mt-24 border-y border-[#DCE6DC] bg-white px-5 py-16 sm:px-8 lg:px-12 lg:py-24">
        <div className="mx-auto max-w-[1304px]"><div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><p className={label}>Events &amp; programmes</p><h2 className={heading+' mt-4'}>Meet. Learn. Create.</h2></div><Link href="/events" className={light}>View all events <ArrowUpRight size={17} aria-hidden="true"/></Link></div>
          {events.length>0?<div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{events.map(event=><EventCard key={event.id} event={event}/>)}</div>:<><p className="mb-5 text-sm text-[#526657]">{unavailable?'Upcoming events cannot be loaded right now. See the events page or official announcements.':'No upcoming events have been published yet. Explore our previous event announcement below.'}</p><article className="grid overflow-hidden rounded-2xl border border-[#DCE6DC] bg-[#F8F7F2] lg:grid-cols-[0.8fr_1fr]"><div className="relative flex min-h-[240px] flex-col justify-between overflow-hidden bg-[#103D28] p-8 text-white"><div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-28 h-80 w-80 rounded-full border-[55px] border-[#0BB457]/25"/><p className="relative text-sm font-semibold text-[#C3D8C9]">Creators Circle event</p><div className="relative"><p className="text-[clamp(3rem,7vw,5.5rem)] font-black leading-none tracking-[-0.06em] text-[#F5B900]">STEP UP</p><p className="mt-3 text-lg font-medium">Level up. Create more.</p></div></div><div className="p-7 sm:p-9"><span className="rounded-full bg-[#E3ECE2] px-3 py-1 text-xs font-semibold text-[#526657]">Past event</span><h3 className="mt-4 text-2xl font-semibold tracking-tight">STEP UP</h3><p className="mt-3 flex items-center gap-2 text-sm font-medium text-[#526657]"><CalendarDays size={17} aria-hidden="true"/>29 November 2026 · Ibadan, Nigeria</p><p className="mt-4 max-w-[480px] text-sm leading-7 text-[#526657]">Discover the original event announcement and follow Creators Circle for future gatherings.</p><a href={eventPost} target="_blank" rel="noopener noreferrer" className={ink+' mt-6'}>View announcement <ArrowUpRight size={16} aria-hidden="true"/></a></div></article></>}
        </div>
      </section>
      <section id="join" className="scroll-mt-24 px-5 py-14 sm:px-8 lg:px-12 lg:py-20">
        <div className="mx-auto flex max-w-[1304px] flex-col items-start justify-between gap-8 rounded-[28px] bg-[#F5B900] p-7 sm:p-12 lg:flex-row lg:items-center lg:p-14"><div><h2 className={heading+' max-w-[690px]'}>Let’s create something meaningful.</h2><p className="mt-4 max-w-[600px] text-base leading-7 text-[#253925]">Apply for membership and take your next step with a community that values faith, skill and connection.</p></div><Link href="/join" className={ink+' shrink-0'}>Apply for membership <ArrowUpRight size={18} aria-hidden="true"/></Link></div>
      </section>
    </main>
    <footer className="bg-[#081D14] px-5 pb-6 pt-12 text-white sm:px-8 lg:px-12"><div className="mx-auto max-w-[1304px]">
      <div className="grid gap-9 border-b border-white/15 pb-10 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_1fr]"><div><Link href="/" className={'inline-flex items-center gap-3 '+focus}><Image src="/images/creators-circle-logo.webp" alt="Creators Circle logo" width={569} height={531} className="h-16 w-[69px] object-contain"/><span className="text-lg font-semibold">Creators Circle</span></Link><p className="mt-3 max-w-[290px] text-sm leading-7 text-[#B9CCC0]">Building Kingdom creatives through faith, connection and purpose.</p></div>
        <div><h2 className="mb-4 text-sm font-semibold">Explore</h2><div className="flex flex-col items-start gap-3 text-sm text-[#B9CCC0]"><Link href="#about" className="hover:text-[#F5B900]">About us</Link><Link href="#community" className="hover:text-[#F5B900]">Community</Link><Link href="/events" className="hover:text-[#F5B900]">Events</Link><Link href="/member/academy" className="hover:text-[#F5B900]">Creative Academy</Link></div></div>
        <div><h2 className="mb-4 text-sm font-semibold">Membership</h2><div className="flex flex-col items-start gap-3 text-sm text-[#B9CCC0]"><Link href="/join" className="hover:text-[#F5B900]">Apply to join</Link><Link href="/member" className="hover:text-[#F5B900]">Member sign in</Link><Link href="/member/directory" className="hover:text-[#F5B900]">Creator Directory</Link></div></div>
        <div><h2 className="mb-4 text-sm font-semibold">Stay connected</h2><a href={instagram} target="_blank" rel="noopener noreferrer" className={'inline-flex items-center gap-2 text-sm text-[#B9CCC0] hover:text-[#F5B900] '+focus}><Camera size={18} aria-hidden="true"/>Instagram <ArrowUpRight size={15} aria-hidden="true"/></a></div>
      </div><div className="flex flex-wrap justify-between gap-3 pt-6 text-xs text-[#B9CCC0]"><span>© {new Date().getFullYear()} Creators Circle.</span><Link href="/privacy-policy" className="hover:text-[#F5B900]">Privacy Policy</Link><span>Create. Connect. Grow.</span></div>
    </div></footer>
  </div>;
}
