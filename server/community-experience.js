import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
export const privacyVersion='2026-12-07.1';
export const fingerprintPattern=/^[a-f0-9]{64}$/;
const field=(v,max,min=1)=>typeof v==='string'&&v.trim().length>=min&&v.trim().length<=max&&!/[\u0000-\u001f]/.test(v);
export function entryInput(input){
 if(!input||!fingerprintPattern.test(input.fingerprint||''))return null;
 const fields=['action','campaignId','requestId','mode','fingerprint'];
 if(input.mode==='returning')return Object.keys(input).every(k=>fields.includes(k))?{mode:'returning',fingerprint:input.fingerprint}:null;
 if(input.mode!=='register'||input.country!=='US'||input.state!=='VA'||input.ageConfirmed!==true||input.rulesAccepted!==true||input.privacyAccepted!==true||typeof input.anonymousDirectory!=='boolean'||typeof input.emailNotices!=='boolean'||Object.keys(input).some(k=>![...fields,'country','state','ageConfirmed','rulesAccepted','privacyAccepted','anonymousDirectory','emailNotices'].includes(k)))return null;
 return {mode:'register',fingerprint:input.fingerprint,country:'US',state:'VA',ageConfirmed:true,rulesAccepted:true,privacyAccepted:true,anonymousDirectory:input.anonymousDirectory,emailNotices:input.emailNotices};
}
export function shippingInput(value){
 if(!value||Array.isArray(value)||typeof value!=='object'||Object.keys(value).some(k=>!['name','address','unit','city','state','postal','country','confirmed'].includes(k))||value.confirmed!==true||!field(value.name,120)||!field(value.address,160)||!field(value.city,80)||value.state!=='VA'||value.country!=='US'||!/^\d{5}(?:-\d{4})?$/.test(value.postal||'')||(value.unit&&!field(value.unit,60)))return null;
 return {name:value.name.trim(),address:value.address.trim(),unit:(value.unit||'').trim(),city:value.city.trim(),state:'VA',postal:value.postal,country:'US'};
}
function key(env){const v=env.UNIVERSE_COMMUNITY_SHIPPING_KEY;if(typeof v!=='string'||!/^[a-f0-9]{64}$/i.test(v))throw Error('Shipping encryption not configured');return Buffer.from(v,'hex');}
export function encryptShipping(data,campaign,env){const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key(env),iv);cipher.setAAD(Buffer.from(campaign));const ciphertext=Buffer.concat([cipher.update(JSON.stringify(data),'utf8'),cipher.final()]);return ['v1',iv.toString('base64url'),cipher.getAuthTag().toString('base64url'),ciphertext.toString('base64url')].join('.');}
export function decryptShipping(value,campaign,env){const [v,iv,tag,data]=value.split('.');if(v!=='v1'||!data)throw Error('Invalid encrypted claim');const d=createDecipheriv('aes-256-gcm',key(env),Buffer.from(iv,'base64url'));d.setAAD(Buffer.from(campaign));d.setAuthTag(Buffer.from(tag,'base64url'));return JSON.parse(Buffer.concat([d.update(Buffer.from(data,'base64url')),d.final()]).toString('utf8'));}
export function notificationTemplate(kind,campaign){
 const copy={entry:'Your free entry is confirmed.',winner:'A giveaway update is available. Sign in to securely view your prize and claim deadline.',claim:'Your claim was submitted for eligibility review.',deadline:'Your claim deadline is approaching. Sign in to review the deadline.',fulfilled:'Your prize fulfillment record has been updated.'};
 if(!Object.hasOwn(copy,kind))throw Error('Unsupported notice');
 return {subject:'SheeTy Universe · Giveaway update',text:'SheeTy Universe\n'+copy[kind]+'\nVisit https://www.sheethole.net/sweepstakes.html\nNo fee or purchase is required. Campaign: '+campaign};
}
// No production provider is registered. Explicit mock injection only: no API sends or subscriptions.
export function notificationAdapter({provider=null,approved=false}={}){
 return {enabled:approved&&!!provider,async deliver(kind,campaign,verifiedEmail){if(!approved||!provider)return {status:'disabled'};if(typeof verifiedEmail!=='string'||!/^\S+@\S+\.\S+$/.test(verifiedEmail))return {status:'rejected'};return provider.send({to:verifiedEmail,...notificationTemplate(kind,campaign)});}};
}
