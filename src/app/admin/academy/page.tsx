import Link from 'next/link';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import { getAdmin,adminDataClient } from '../admin-auth';
import { CourseForm,LessonForm } from './academy-form';
import { COURSE_FIELDS,LESSON_FIELDS,emptyCourse,emptyLesson,first,validId,pageNumber,type Course,type Lesson,type CourseValues,type LessonValues } from '../../academy/model';
export const dynamic='force-dynamic';
export const metadata={title:'Academy Administration | Creators Circle',robots:{index:false,follow:false},referrer:'same-origin' as const};
const SIZE=12;
const badge=(status:string)=>'rounded-full px-3 py-1 text-xs font-semibold '+(status==='published'?'bg-[#DDF4E3] text-[#14663B]':status==='draft'?'bg-[#FCECC0] text-[#745708]':'bg-[#EDF0E9] text-[#526657]');
const link='rounded-full border border-[#187C49] px-4 py-2 text-sm font-semibold text-[#14663B] hover:bg-[#E3F5E6]';
export default async function AdminAcademy({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
  if(!await getAdmin())redirect('/admin?error=expired');
  const q=await searchParams,courseId=first(q.course)||'',lessonId=first(q.lesson)||'',page=pageNumber(q.page),lessonPage=pageNumber(q.lessonPage);
  let courses:Course[]=[],course:Course|null=null,lessons:Pick<Lesson,'id'|'title'|'position'|'status'>[]=[],lesson:Lesson|null=null,error=false,next=false,lessonNext=false,enrolled=0;
  try{
    const client=adminDataClient();
    const list=await client.from('academy_courses').select(COURSE_FIELDS).order('updated_at',{ascending:false}).order('id').range((page-1)*SIZE,page*SIZE);
    if(list.error)error=true;else{const rows=(list.data??[]) as Course[];courses=rows.slice(0,SIZE);next=rows.length>SIZE&&page<1001;}
    if(courseId){
      if(!validId(courseId))error=true;
      else{
        const [c,l,e]=await Promise.all([
          client.from('academy_courses').select(COURSE_FIELDS).eq('id',courseId).maybeSingle(),
          client.from('academy_lessons').select('id,title,position,status').eq('course_id',courseId).order('position').order('id').range((lessonPage-1)*SIZE,lessonPage*SIZE),
          client.from('academy_enrollments').select('course_id',{count:'exact',head:true}).eq('course_id',courseId)
        ]);
        if(c.error||!c.data||l.error||e.error)error=true;
        else{course=c.data as Course;const rows=l.data??[];lessons=rows.slice(0,SIZE);lessonNext=rows.length>SIZE&&lessonPage<1001;enrolled=e.count??0;}
        if(lessonId){if(!validId(lessonId))error=true;else{const result=await client.from('academy_lessons').select(LESSON_FIELDS).eq('course_id',courseId).eq('id',lessonId).maybeSingle();if(result.error||!result.data)error=true;else lesson=result.data as Lesson;}}
      }
    }
  }catch{error=true;}
  const notice=first(q.notice);
  const courseHref=(id:string)=>'/admin/academy?course='+id;
  const pageHref=(n:number)=>'/admin/academy?page='+n+(course? '&course='+course.id:'');
  const lessonHref=(n:number)=>courseHref(courseId)+'&lessonPage='+n+(lesson?'&lesson='+lesson.id:'');
  const cv:CourseValues=course?{title:course.title,summary:course.summary,category:course.category,level:course.level,instructor:course.instructor,access_tier:course.access_tier,status:course.status}:emptyCourse;
  const lv:LessonValues=lesson?{title:lesson.title,position:String(lesson.position),body:lesson.body,resource_type:lesson.resource_type,resource_url:lesson.resource_url,status:lesson.status}:{...emptyLesson,position:String(Math.min(10000,(lessons.at(-1)?.position??0)+1))};
  return <div className="min-h-screen bg-[#F5F7F1] text-[#10271C]"><header className="bg-[#081D14] text-white"><div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-8"><Link href="/admin" className="flex items-center gap-3"><Image src="/images/creators-circle-logo.webp" alt="Creators Circle" width={569} height={531} className="h-14 w-16 object-contain"/><span className="hidden font-semibold sm:inline">Creators Circle</span></Link><Link href="/admin" className="rounded-full border border-white/25 px-4 py-2.5 text-sm font-semibold">← Administration</Link></div></header>
    <main className="mx-auto max-w-[1320px] px-5 py-8 sm:px-8 sm:py-12">
      <h1 className="text-4xl font-semibold tracking-[-0.05em] sm:text-5xl">Creative Academy</h1><p className="mt-3 text-sm leading-6 text-[#526657]">Build courses, organise lessons and publish resources for members.</p>
      {(notice==='course'||notice==='lesson')&&<p role="status" className="mt-5 rounded-xl bg-[#DDF4E3] p-4 text-sm font-semibold text-[#14663B]">{notice==='course'?'Course saved.':'Lesson saved.'}</p>}
      {error?<div role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">Unable to load academy records. Run the complete Phase 12 SQL file and check the selected course. <Link className="font-bold underline" href="/admin/academy">Return to academy</Link></div>:<>
      <div className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
        <section className="rounded-2xl border border-[#DDE3D9] bg-white p-6"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">{course?'Edit course':'Create a course'}</h2>{course&&<Link className={link} href="/admin/academy">New course</Link>}</div><CourseForm key={course?.id??'new'} id={course?.id??''} initial={cv}/></section>
        <section className="rounded-2xl border border-[#DDE3D9] bg-white p-6"><h2 className="text-xl font-semibold">Course catalogue</h2>{courses.length===0&&<p className="mt-4 text-sm text-[#526657]">No courses on this page. Add your first course.</p>}<div className="mt-5 space-y-3">{courses.map(c=><article key={c.id} className="rounded-xl border border-[#DDE3D9] p-4"><div className="flex flex-wrap items-center gap-2"><span className={badge(c.status)}>{c.status}</span><span className="text-xs text-[#526657]">{c.access_tier==='premium'?'Premium (developing)':'Free'} · {c.category}</span></div><h3 className="mt-3 break-words font-semibold">{c.title}</h3><p className="mt-2 line-clamp-2 break-words text-sm text-[#526657]">{c.summary}</p><Link className={link+' mt-3 inline-flex'} href={courseHref(c.id)}>Manage course & lessons</Link></article>)}</div>{(page>1||next)&&<nav className="mt-5 flex justify-center gap-4 text-sm">{page>1&&<Link href={pageHref(page-1)}>Previous</Link>}<span>Page {page}</span>{next&&<Link href={pageHref(page+1)}>Next</Link>}</nav>}</section>
      </div>
      {course&&<section className="mt-8"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="break-words text-2xl font-semibold">Lessons · {course.title}</h2><p className="mt-1 text-sm text-[#526657]">{enrolled} enrolled member{enrolled===1?'':'s'}</p></div>{lesson&&<Link className={link} href={courseHref(course.id)}>New lesson</Link>}</div><div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start"><div className="rounded-2xl border border-[#DDE3D9] bg-white p-6"><h3 className="text-lg font-semibold">{lesson?'Edit lesson':'Create lesson'}</h3><LessonForm key={course.id+':'+(lesson?.id??'new')} course={course.id} id={lesson?.id??''} initial={lv}/></div><div className="rounded-2xl border border-[#DDE3D9] bg-white p-6"><h3 className="text-lg font-semibold">Lesson order</h3>{!lessons.length&&<p className="mt-4 text-sm text-[#526657]">No lessons on this page.</p>}<div className="mt-4 space-y-3">{lessons.map(l=><article key={l.id} className="rounded-xl border border-[#DDE3D9] p-4"><span className={badge(l.status)}>{l.status}</span><p className="mt-3 break-words font-semibold">{l.position}. {l.title}</p><Link className={link+' mt-3 inline-flex'} href={courseHref(course.id)+'&lesson='+l.id+'&lessonPage='+lessonPage}>Edit lesson</Link></article>)}</div>{(lessonPage>1||lessonNext)&&<nav className="mt-5 flex justify-center gap-4 text-sm">{lessonPage>1&&<Link href={lessonHref(lessonPage-1)}>Previous</Link>}<span>Page {lessonPage}</span>{lessonNext&&<Link href={lessonHref(lessonPage+1)}>Next</Link>}</nav>}</div></div></section>}
      </>}
    </main></div>;
}
