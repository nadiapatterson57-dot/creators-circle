'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { Menu, X, ArrowUpRight } from 'lucide-react';

const links=[{label:'About',href:'/#about'},{label:'Community',href:'/#community'},{label:'Events',href:'/events'},{label:'Learning',href:'/#resources'}];
const focus='focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#14663B]';
export default function HomeNav(){
  const [open,setOpen]=useState(false);
  return <header className="sticky top-0 z-50 border-b border-[#DCE6DC] bg-[#FCFCF8] text-[#10271C]">
    <div className="mx-auto flex h-[76px] max-w-[1400px] items-center justify-between gap-4 px-5 sm:px-8 lg:px-12">
      <Link href="/" onClick={()=>setOpen(false)} className={'inline-flex shrink-0 items-center gap-3 '+focus} aria-label="Creators Circle homepage">
        <Image src="/images/creators-circle-logo.webp" alt="Creators Circle logo" width={569} height={531} className="h-12 w-[52px] rounded-md bg-[#081D14] object-contain"/>
        <span className="text-[17px] font-bold tracking-tight sm:text-lg">Creators Circle</span>
      </Link>
      <nav aria-label="Main navigation" className="hidden items-center gap-6 lg:flex">{links.map(item=><Link key={item.href} href={item.href} className={'text-sm font-semibold text-[#43594B] transition hover:text-[#14663B] '+focus}>{item.label}</Link>)}</nav>
      <div className="hidden items-center gap-3 lg:flex"><Link href="/member" className={'rounded-full px-3 py-2.5 text-sm font-semibold text-[#14663B] hover:bg-[#E4F2E7] '+focus}>Member sign in</Link><Link href="/join" className={'inline-flex items-center gap-2 rounded-full bg-[#081D14] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#14663B] '+focus}>Join the Circle <ArrowUpRight size={17} aria-hidden="true"/></Link></div>
      <button type="button" aria-label={open?'Close navigation':'Open navigation'} aria-expanded={open} aria-controls="mobile-navigation" onClick={()=>setOpen(v=>!v)} className={'rounded-xl border border-[#DCE6DC] p-2.5 lg:hidden '+focus}>{open?<X size={23} aria-hidden="true"/>:<Menu size={23} aria-hidden="true"/>}</button>
    </div>
    {open&&<nav id="mobile-navigation" aria-label="Mobile navigation" className="border-t border-[#DCE6DC] px-5 pb-5 pt-3 lg:hidden"><div className="mx-auto max-w-[1400px] space-y-1">{links.map(item=><Link key={item.href} href={item.href} onClick={()=>setOpen(false)} className={'block rounded-lg px-3 py-3 text-sm font-semibold hover:bg-[#EDF4EA] '+focus}>{item.label}</Link>)}<div className="grid gap-2 border-t border-[#DCE6DC] pt-3 sm:grid-cols-2"><Link href="/member" onClick={()=>setOpen(false)} className={'rounded-full border border-[#14663B] px-5 py-3 text-center text-sm font-semibold text-[#14663B] '+focus}>Member sign in</Link><Link href="/join" onClick={()=>setOpen(false)} className={'rounded-full bg-[#081D14] px-5 py-3 text-center text-sm font-semibold text-white '+focus}>Join the Circle</Link></div></div></nav>}
  </header>;
}
