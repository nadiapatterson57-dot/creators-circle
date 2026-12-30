'use client';
import { useEffect, useRef, useState } from 'react';
import { toCanvas } from 'qrcode';

type Props={name:string;number:string;issued:string;url:string};
function picture(src:string) {
  return new Promise<HTMLImageElement|null>(resolve=>{
    const img=new Image();
    img.onload=()=>resolve(img); img.onerror=()=>resolve(null); img.src=src;
  });
}
export default function CardImage({name,number,issued,url}:Props) {
  const ref=useRef<HTMLCanvasElement>(null);
  const [png,setPng]=useState('');
  const [failed,setFailed]=useState(false);
  const [zoom,setZoom]=useState(false);
  const [qr,setQr]=useState('');
  useEffect(()=>{
    let stopped=false;
    setPng('');setFailed(false);setQr('');
    async function paint(){
      const code=document.createElement('canvas');
      await toCanvas(code,url,{margin:4,scale:10,errorCorrectionLevel:'M'});
      const [logo,photo]=await Promise.all([picture('/images/creators-circle-logo.webp'),picture('/member/profile/avatar')]);
      const canvas=ref.current;
      if(stopped||!canvas)return;
      const c=canvas.getContext('2d');
      if(!c)throw new Error('Canvas unavailable');
      const bg=c.createLinearGradient(0,0,1360,860);
      bg.addColorStop(0,'#061d15');bg.addColorStop(1,'#115b3a');
      c.fillStyle=bg;c.fillRect(0,0,1360,860);
      for(let r=225;r<680;r+=22){
        c.strokeStyle='rgba(142,221,155,.13)';c.lineWidth=2;c.beginPath();c.arc(1340,-90,r,0,Math.PI*2);c.stroke();
      }
      function label(t:string,x:number,y:number,size:number,color:string,weight=600,max=1200){
        if(!c)return;
        c.font=weight+' '+size+'px Arial, sans-serif';c.fillStyle=color;c.fillText(t,x,y,max);
      }
      if(logo)c.drawImage(logo,58,34,148,138);
      label('Creators Circle',logo?230:66,111,51,'#fff',700);
      label('MEMBERSHIP  /  ID',950,105,30,'#ffca27',700,340);
      c.fillStyle='#458065';c.fillRect(66,193,1228,2);
      c.save();c.beginPath();c.arc(184,356,116,0,2*Math.PI);c.clip();
      if(photo)c.drawImage(photo,68,240,232,232);
      else {c.fillStyle='#dcefd9';c.fillRect(68,240,232,232);c.textAlign='center';label(name.split(/\s+/).slice(0,2).map(p=>p[0]).join('').toUpperCase(),184,387,80,'#103e28',700,190);}
      c.restore();
      label('MEMBER NUMBER',345,326,26,'#b8d7c6');
      label(number,345,391,49,'#ffca27',700,490);
      const words=name.split(/\s+/);let top='',bottom='';
      c.font='700 62px Arial';
      for(const word of words){if(!bottom && c.measureText((top+' '+word).trim()).width<760)top=(top+' '+word).trim();else bottom=(bottom+' '+word).trim();}
      label(top||bottom,66,568,62,'#fff',700,765);
      if(top&&bottom)label(bottom,66,633,57,'#fff',700,765);
      label('Card issued  ·  '+issued,68,699,30,'#d1e7d8',400);
      c.imageSmoothingEnabled=false;
      c.drawImage(code,870,238,420,420);
      label('Scan to verify membership',879,704,30,'#fff',600,410);
      c.fillStyle='#458065';c.fillRect(66,758,1228,2);
      label('CREATE.    CONNECT.    GROW.',66,819,25,'#ffca27');
      label(new URL(url).hostname,807,819,26,'#d1e7d8',400,485);
      setQr(code.toDataURL());setPng(canvas.toDataURL('image/png'));
    }
    void paint().catch(()=>{if(!stopped)setFailed(true)});
    return ()=>{stopped=true};
  },[url,name,issued,number]);
  return <section className="space-y-4">
    <canvas width={1360} height={860} ref={ref} className={png?'block h-auto w-full rounded-2xl shadow-lg':'hidden'} aria-label={'Creators Circle membership card for '+name+', '+number+', issued '+issued}/>
    {!png&&<p role="status">{failed?'Could not render your card. Reload this page.':'Preparing your card…'}</p>}
    {png&&<div className="flex flex-wrap gap-3">
      <a download={number+'.png'} href={png} className="rounded-xl bg-[#F5B900] px-5 py-3 text-sm font-bold text-[#081D14]">Download PNG</a>
      <button aria-expanded={zoom} onClick={()=>setZoom(!zoom)} className="rounded-xl border border-[#b3c6b8] bg-white px-5 py-3 text-sm font-semibold">{zoom?'Hide QR':'Enlarge QR'}</button>
      <a href={url} target="_blank" rel="noreferrer" className="px-3 py-3 text-sm font-semibold text-[#14663B] underline">Check verification</a>
    </div>}
    {zoom&&qr&&<img src={qr} width={440} height={440} alt={'Verification QR for '+number} className="mx-auto h-auto w-full max-w-[440px]"/>}
  </section>;
}
