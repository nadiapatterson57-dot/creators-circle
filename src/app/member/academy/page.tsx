import Link from 'next/link';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import { getMember } from '../member-auth';
import { profileClient } from '../profile/profile-data';
import { PendingSubmit } from '../../components/auth-form';
import { categories,first,validId,pageNumber,progressPercent,safeUrl,type Catalogue,type Material } from '../../academy/model';
import { updateLearning } from './actions';
export const dynamic='force-dynamic';
export const metadata={title:'Creative Academy | Creators Circle',robots:{index:false,follow:false},referrer:'same-origin' as const};
const SIZE=12;
const notices:Record<string,string>={enrolled:'You are enrolled. Start learning below.',progress:'Your learning progress has been updated.',unavailable:'This course or lesson is not available for learning.',unauthorized:'Your approved membership or enrolment could not be verified.',invalid:'Invalid request.',error:'Unable to save your changes. Try again.'};
const primary='rounded-full bg-[#F5B900] px-5 py-3 text-sm font-bold text-[#081D14] hover:bg-[#FFD34D]';
const secondary='rounded-full border border-[#DDE3D9] bg-white px-5 py-3 text-sm font-semibold text-[#14663B]';
function Progress({course}:{course:Catalogue}){
  const total=Number(course.lesson_count),done=Number(course.completed_count),percent=progressPercent(done,total);
  return <div className="mt-4"><div className="flex justify-between gap-3 text-xs font-semibold text-[#526657]"><span>{done} of {total} published lessons completed</span><span>{percent}%</span></div><progress value={percent} max={100} aria-label="Course progress" className="mt-2 h-2.5 w-full overflow-hidden rounded-full accent-[#14663B]"/></div>;
}
function CourseCard({course}:{course:Catalogue}){
  return <article className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#DDE3D9] bg-white"><div className="flex items-center justify-between gap-3 bg-[#103D28] p-5 text-white"><span className="text-sm font-semibold">{course.category}</span><span className="rounded-full bg-[#F5B900] px-3 py-1 text-xs font-bold text-[#081D14]">{course.access_tier==='premium'?'Premium · Developing':'Free'}</span></div><div className="flex flex-1 flex-col p-6"><p className="text-xs font-semibold text-[#526657]">{course.level} · {course.lesson_count} lessons</p><h2 className="mt-3 break-words text-2xl font-semibold tracking-tight">{course.title}</h2>{course.instructor&&<p className="mt-2 break-words text-sm font-medium">Instructor: {course.instructor}</p>}<p className="mt-3 flex-1 whitespace-pre-wrap break-words text-sm leading-6 text-[#526657]">{course.summary}</p>{course.enrolled&&<Progress course={course}/>}<Link href={'/member/academy?course='+course.id} className={primary+' mt-5 w-fit'}>{course.access_tier==='premium'?'View course':course.enrolled?'Continue learning':'Explore course'}</Link></div></article>;
}
export default async function MemberAcademy({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
  const member=await getMember();if(!member)redirect('/member');
  const query=await searchParams,mine=first(query.view)==='mine',rawCourse=first(query.course)||'',id=validId(rawCourse)?rawCourse:null,page=pageNumber(query.page);
  const rawCategory=first(query.category)||'',category=(categories as readonly string[]).includes(rawCategory)?rawCategory:'';
  let courses:Catalogue[]=[],course:Catalogue|null=null,lessons:Material[]=[],error=false,next=false;
  try{
    const client=profileClient(),identity={p_application_id:member.id,p_auth_user_id:member.auth_user_id};
    const list=await client.rpc('cc_academy_catalogue',{...identity,p_mine:id?false:mine,p_category:id?'':category,p_course_id:id,p_offset:id?0:(page-1)*SIZE});
    if(list.error)error=true;else{const rows=(list.data??[]) as Catalogue[];courses=rows.slice(0,SIZE);next=rows.length>SIZE&&page<1001;course=id?courses[0]??null:null;}
    if(course?.enrolled&&course.access_tier==='free'){
      const result=await client.rpc('cc_academy_materials',{...identity,p_course_id:course.id,p_offset:(page-1)*SIZE});
      if(result.error)error=true;else{const rows=(result.data??[]) as Material[];lessons=rows.slice(0,SIZE);next=rows.length>SIZE&&page<1001;}
    }
  }catch{error=true;}
  const notice=first(query.notice)||'';
  const href=(n:number)=>id?'/member/academy?course='+id+'&page='+n:'/member/academy?view='+(mine?'mine':'all')+'&category='+encodeURIComponent(category)+'&page='+n;
  return <div className="min-h-screen bg-[#F5F7F1] text-[#10271C]"><header className="bg-[#081D14] text-white"><div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3 px-5 py-3 sm:px-8"><Link href="/member" className="flex items-center gap-3"><Image src="/images/creators-circle-logo.webp" alt="Creators Circle" width={569} height={531} className="h-14 w-16 object-contain"/><span className="hidden font-semibold sm:inline">Creators Circle</span></Link><Link href="/member" className="rounded-full border border-white/25 px-4 py-2.5 text-sm font-semibold">← Dashboard</Link></div></header>
    <main className="mx-auto max-w-[1280px] px-5 py-8 sm:px-8 sm:py-12">
      <section className="relative overflow-hidden rounded-2xl bg-[#081D14] p-8 text-white sm:p-12"><div aria-hidden="true" className="pointer-events-none absolute -right-28 -top-24 h-80 w-80 rounded-full border-[50px] border-[#0BB457]/20"/><div className="relative"><p className="text-sm font-semibold text-[#B9CCC0]">Creators Circle</p><h1 className="mt-3 text-4xl font-semibold tracking-[-0.05em] sm:text-6xl">Creative <span className="text-[#F5B900]">Academy.</span></h1><p className="mt-4 max-w-[650px] leading-7 text-[#B9CCC0]">Build practical skills, explore learning resources and grow your craft at your own pace.</p></div></section>
      <nav aria-label="Academy navigation" className="mt-6 flex flex-wrap gap-3"><Link href="/member/academy" className={!id&&!mine?primary:secondary}>All courses</Link><Link href="/member/academy?view=mine" className={!id&&mine?primary:secondary}>My learning</Link></nav>
      {Object.hasOwn(notices,notice)&&<p role="status" className="mt-5 rounded-xl bg-white p-4 text-sm font-medium">{notices[notice]}</p>}
      {error?<p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">The academy is temporarily unavailable. Please try again later.</p>:id?course?<section className="mt-6">
        <div className="rounded-2xl border border-[#DDE3D9] bg-white p-6 sm:p-8"><div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#526657]"><span>{course.category}</span> · <span>{course.level}</span> · <span>{course.lesson_count} published lessons</span></div><h2 className="mt-3 break-words text-3xl font-semibold tracking-tight">{course.title}</h2>{course.instructor&&<p className="mt-2 break-words text-sm">Instructor: {course.instructor}</p>}<p className="mt-4 whitespace-pre-wrap break-words text-sm leading-7 text-[#526657]">{course.summary}</p>
          {course.access_tier==='premium'?<p className="mt-5 rounded-xl bg-[#FCECC0] p-4 text-sm font-semibold text-[#745708]">Premium access is developing. No payment or enrolment is available yet.</p>:course.enrolled?<Progress course={course}/>:Number(course.lesson_count)>0?<form action={updateLearning} className="mt-5"><input type="hidden" name="course" value={course.id}/><input type="hidden" name="choice" value="enroll"/><PendingSubmit label="Enrol for free" pendingLabel="Enrolling…" className={primary}/></form>:<p className="mt-4 text-sm text-[#526657]">Lessons are coming soon.</p>}
        </div>
        {course.enrolled&&course.access_tier==='free'&&<div className="mt-6"><h2 className="text-2xl font-semibold tracking-tight">Your lessons</h2>{!lessons.length&&<p className="mt-4 rounded-xl bg-white p-5 text-sm text-[#526657]">No published lessons on this page.</p>}<div className="mt-4 space-y-4">{lessons.map(lesson=>{const url=safeUrl(lesson.resource_url);return <article key={lesson.id} className="rounded-2xl border border-[#DDE3D9] bg-white p-6 sm:p-8"><div className="flex flex-wrap items-center justify-between gap-3"><p className="text-xs font-semibold text-[#526657]">Lesson {lesson.position}</p><span className={'rounded-full px-3 py-1 text-xs font-semibold '+(lesson.completed?'bg-[#DDF4E3] text-[#14663B]':'bg-[#FCECC0] text-[#745708]')}>{lesson.completed?'Completed':'Not completed'}</span></div><h3 className="mt-3 break-words text-xl font-semibold">{lesson.title}</h3><p className="mt-4 whitespace-pre-wrap break-words text-sm leading-7 text-[#526657]">{lesson.body}</p>{url&&<a href={url} target="_blank" rel="noopener noreferrer" className={secondary+' mt-5 inline-flex'}>Open {lesson.resource_type.toLowerCase()} resource ↗</a>}<form action={updateLearning} className="mt-5"><input type="hidden" name="course" value={course.id}/><input type="hidden" name="lesson" value={lesson.id}/><input type="hidden" name="choice" value={lesson.completed?'undo':'complete'}/><input type="hidden" name="page" value={page}/><PendingSubmit label={lesson.completed?'Mark incomplete':'Mark lesson complete'} pendingLabel="Saving…" className={lesson.completed?secondary:primary}/></form></article>;})}</div></div>}
      </section>:<p className="mt-5 rounded-xl bg-white p-6 text-sm text-[#526657]">This course is unavailable or has been unpublished.</p>:<>
        <form method="get" action="/member/academy" className="mt-5 flex flex-wrap items-end gap-3 rounded-2xl border border-[#DDE3D9] bg-white p-5"><input type="hidden" name="view" value={mine?'mine':'all'}/><label className="block max-w-full flex-1 text-sm font-semibold">Category<select name="category" defaultValue={category} className="mt-2 block w-full rounded-xl border border-[#DDE3D9] px-4 py-3 text-sm"><option value="">All categories</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label><button className={primary} type="submit">Filter courses</button></form>
        {courses.length===0?<p className="mt-5 rounded-xl bg-white p-6 text-sm text-[#526657]">{mine?'No enrolled courses match this filter.':'No published courses match this filter yet.'}</p>:<div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{courses.map(c=><CourseCard key={c.id} course={c}/>)}</div>}
      </>}
      {!error&&(page>1||next)&&<nav aria-label="Academy pages" className="mt-6 flex justify-center gap-4 text-sm">{page>1&&<Link href={href(page-1)} className="font-semibold text-[#14663B]">Previous</Link>}<span>Page {page}</span>{next&&<Link href={href(page+1)} className="font-semibold text-[#14663B]">Next</Link>}</nav>}
    </main><footer className="border-t border-[#DDE3D9] p-6 text-center text-xs text-[#526657]">Creators Circle — Create. Connect. Grow.</footer></div>;
}
