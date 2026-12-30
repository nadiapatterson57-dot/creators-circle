'use server';
import { profileClient } from '../member/profile/profile-data';

export type CheckResult = {state:'active';number:string;initials:string;checked:string}|{state:'invalid'|'unavailable'};
export async function checkCard(token:string):Promise<CheckResult>{
  if(typeof token!=='string'||!/^([a-f0-9]{8})-([a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(token))return {state:'invalid'};
  try {
    const {data,error}=await profileClient().rpc('cc_card_verify',{p_key:token});
    if(error)return {state:'unavailable'};
    if(!data)return {state:'invalid'};
    if(typeof data.number!=='string'||typeof data.initials!=='string')return {state:'unavailable'};
    return {state:'active',number:data.number,initials:data.initials,checked:new Date().toISOString()};
  }catch{return {state:'unavailable'};}
}
