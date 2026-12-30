'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {checkCard,type CheckResult} from './check';

export default function Verification(){
  const [result,setResult]=useState<CheckResult|null>(null);
  const serial=useRef(0);
  const refresh=useCallback(async()=>{
    const id=++serial.current;
    setResult(null);
    const key=window.location.hash.slice(1);
    try{
      const next=await checkCard(key);
      if(id===serial.current)setResult(next);
    }catch{if(id===serial.current)setResult({state:'unavailable'});}
  },[]);
  useEffect(()=>{
    void refresh();
    function visible(){if(document.visibilityState==='visible')void refresh();}
    window.addEventListener('hashchange',refresh);
    document.addEventListener('visibilitychange',visible);
    return ()=>{serial.current++;window.removeEventListener('hashchange',refresh);document.removeEventListener('visibilitychange',visible);};
  },[refresh]);
  return <div className="mt-5" aria-live="polite">
    {!result?<p>Checking the membership record…</p>:result.state==='active'?<>
      <p className="rounded-xl bg-[#E0F5E6] p-4 text-lg font-bold text-[#116336]">✓ Active membership</p>
      <p className="mt-5 text-xl font-semibold">{result.number}</p>
      <p className="mt-1">Member initials · {result.initials}</p>
      <p className="mt-3 text-xs text-[#526657]">Checked {new Date(result.checked).toLocaleString('en-GB',{timeZone:'Africa/Lagos'})} WAT</p>
    </>:result.state==='invalid'?<p className="rounded-xl bg-red-50 p-4 font-semibold text-red-800">Membership not verified. Ask for the current card.</p>:<p className="rounded-xl bg-amber-50 p-4 text-amber-900">Verification unavailable. Check your connection and try again.</p>}
    <button disabled={!result} onClick={()=>void refresh()} className="mt-5 rounded-xl bg-[#F5B900] px-6 py-3 text-sm font-bold disabled:opacity-50">Check again</button>
  </div>;
}
