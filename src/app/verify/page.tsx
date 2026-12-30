import Verification from './verification';
export const metadata={title:'Verify membership | Creators Circle',robots:{index:false,follow:false},referrer:'no-referrer' as const};
export default function VerifyPage(){
  return <main className="flex min-h-screen items-center justify-center bg-[#081D14] px-5 py-12 text-[#10271C]">
    <div className="w-full max-w-md rounded-3xl bg-white p-6 text-center sm:p-9">
      <img src="/images/creators-circle-logo.webp" width={90} height={84} alt="Creators Circle" className="mx-auto rounded-xl"/>
      <h1 className="mt-6 text-2xl font-bold tracking-tight">Membership verification</h1>
      <Verification/>
      <noscript>Enable JavaScript and scan the card again.</noscript>
      <p className="mt-7 border-t border-[#DDE5DB] pt-5 text-xs leading-5 text-[#526657]">This check confirms membership only. Compare the number and initials with the card. A copied QR cannot prove the holder’s identity.</p>
    </div>
  </main>;
}
