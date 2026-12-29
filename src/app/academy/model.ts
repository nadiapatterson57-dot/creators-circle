export const categories=['Design','Photography','Media','Content Creation','Technology','Music and Arts','Creative Business','Other'] as const;
export const levels=['Beginner','Intermediate','Advanced','All levels'] as const;
export const tiers=['free','premium'] as const;
export const statuses=['draft','published','archived'] as const;
export const resourceTypes=['Text only','Article','Video','PDF','External link'] as const;
export type CourseValues={title:string;summary:string;category:string;level:string;instructor:string;access_tier:string;status:string};
export type LessonValues={title:string;position:string;body:string;resource_type:string;resource_url:string;status:string};
export type Course=CourseValues&{id:string};
export type Lesson=Omit<LessonValues,'position'>&{id:string;course_id:string;position:number};
export type Catalogue=Omit<Course,'status'>&{enrolled:boolean;lesson_count:number;completed_count:number};
export type Material=Pick<Lesson,'id'|'title'|'position'|'body'|'resource_type'|'resource_url'>&{completed:boolean};
export const COURSE_FIELDS='id,title,summary,category,level,instructor,access_tier,status';
export const LESSON_FIELDS='id,course_id,title,position,body,resource_type,resource_url,status';
export const emptyCourse:CourseValues={title:'',summary:'',category:'Design',level:'Beginner',instructor:'',access_tier:'free',status:'draft'};
export const emptyLesson:LessonValues={title:'',position:'1',body:'',resource_type:'Text only',resource_url:'',status:'draft'};
export const validId=(id:string)=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
export const first=(v?:string|string[])=>Array.isArray(v)?v[0]:v;
export function pageNumber(v?:string|string[]){const n=Number(first(v));return Number.isSafeInteger(n)&&n>=1&&n<=1001?n:1;}
export function safeUrl(value:string){try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password?url.href:null;}catch{return null;}}
export const includes=(values:readonly string[],v:string)=>values.includes(v);
function fields<T extends Record<string,string>>(form:FormData,limits:Record<keyof T,number>){
  const keys=Object.keys(limits) as (keyof T & string)[];
  const read=(key:string)=>{const value=form.get(key);return typeof value==='string'?value.trim():'';};
  return {values:Object.fromEntries(keys.map(k=>[k,read(k).slice(0,limits[k])])) as T,invalid:keys.some(k=>(form.has(k)&&typeof form.get(k)!=='string')||read(k).length>limits[k])};
}
export function readCourse(form:FormData){
  const {values,invalid}=fields<CourseValues>(form,{title:120,summary:2000,category:40,level:30,instructor:120,access_tier:20,status:20});
  const error=invalid?'One or more fields exceed the permitted length.':values.title.length<3||values.summary.length<10?'Enter a title and summary of at least 10 characters.':!includes(categories,values.category)||!includes(levels,values.level)||!includes(tiers,values.access_tier)||!includes(statuses,values.status)?'Choose a valid category, level, access type and status.':'';
  return {values,error,record:error?null:values};
}
export function readLesson(form:FormData){
  const {values,invalid}=fields<LessonValues>(form,{title:120,position:5,body:10000,resource_type:30,resource_url:500,status:20});
  const position=Number(values.position);
  const error=invalid?'One or more fields exceed the permitted length.':values.title.length<3||values.body.length<10?'Enter a title and at least 10 characters of lesson content.':!/^\d{1,5}$/.test(values.position)||!Number.isInteger(position)||position<1||position>10000?'Set the lesson order between 1 and 10000.':!includes(resourceTypes,values.resource_type)||!includes(statuses,values.status)?'Choose a valid resource type and status.':values.resource_type==='Text only'&&values.resource_url?'Choose a linked resource type or remove the URL.':values.resource_type!=='Text only'&&!safeUrl(values.resource_url)?'Enter a valid HTTPS resource URL.':'';
  return {values,error,record:error?null:{...values,position}};
}
export function progressPercent(completed:number,total:number){return total>0?Math.min(100,Math.max(0,Math.round(completed/total*100))):0;}
