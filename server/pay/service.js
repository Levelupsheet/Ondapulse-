import {bundle,paymentAvailability} from './policy.js';
import {verifySheetReceipt,verifyPayPalCapture} from './verify.js';
import {sheetProof,paypalOrder} from './providers.js';
// Never connect the existing Abyss rewards role to this writer. A separate verifier is mandatory.
export async function reconcilePayment({intent,proof,merchantId,db,clock=Date.now}){
 if(!intent||!db||!Number.isSafeInteger(intent.expiresAt)||!Number.isSafeInteger(intent.createdAt)||intent.expiresAt<intent.createdAt)throw Error('Invalid durable intent');
 const evidence=intent.method==='sheet'?verifySheetReceipt(intent,proof):verifyPayPalCapture(intent,proof,merchantId);
 // Delayed finalized on-chain receipts can settle if mined within quote. PayPal capture timestamp checked separately.
 if(intent.method==='paypal'){
  const time=Date.parse(proof.purchase_units[0].payments.captures[0].create_time);
  if(!Number.isFinite(time)||time<intent.createdAt||time>intent.expiresAt||time>clock())throw Error('Capture outside quote; manual review required');
 }
 const expected=bundle(intent.points,intent.method);
 if(intent.cents!==expected.cents)throw Error('Bundle mismatch');
 const {rows}=await db.query('SELECT universe.pay_credit($1,$2,$3,$4) AS points',[intent.id,evidence.provider,evidence.externalId,evidence.amount]);
 if(rows[0]?.points!==expected.credit)throw Error('Unexpected credit receipt');
 return {points:expected.credit,externalId:evidence.externalId};
}
export async function verifyFromProvider(intent,config,db){
 // No production integration can be toggled through an environment variable alone.
 if(config.mode!=='sandbox'||config.isolatedDatabase!==true)throw Error('Production payment processing disabled');
 if(intent.method==='sheet')throw Error('SHEET checkout disabled pending native burn decision and fork audit');
 const proof=await paypalOrder(config,intent.providerOrder);
 return reconcilePayment({intent,proof,merchantId:config.merchantId,db});
}
export const marketplaceStatus=()=>({bundles:[100,300,650,1400,4000].map(points=>({...bundle(points,'paypal'),sheetCredit:bundle(points,'sheet').credit})),methods:paymentAvailability()});
