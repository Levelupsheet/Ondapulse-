import {TOKEN,CHAIN,address,txHash,uint} from './policy.js';
const TRANSFER='0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
const topic=a=>'0x'+a.toLowerCase().slice(2).padStart(64,'0');
const hex=x=>typeof x==='string'&&/^0x[0-9a-f]+$/i.test(x);
export function verifySheetReceipt(intent,proof){
 // Deposit address must be exclusively reserved by the server for this intent; never a customer-supplied address.
 if(intent.method!=='sheet'||intent.chainId!==CHAIN||proof.chainId!==CHAIN||!address(intent.deposit)||!uint(intent.amount)||BigInt(intent.amount)<=0n||!txHash(proof.hash)||!Number.isSafeInteger(intent.createdAt)||!Number.isSafeInteger(intent.expiresAt))throw Error('Invalid payment intent');
 const {receipt,transaction,block,finalized}=proof;
 if(!receipt||!transaction||!block||!finalized||receipt.status!=='0x1'||receipt.transactionHash?.toLowerCase()!==proof.hash.toLowerCase()||transaction.hash?.toLowerCase()!==proof.hash.toLowerCase()||!txHash(receipt.blockHash)||block.hash!==receipt.blockHash||transaction.blockHash!==receipt.blockHash||!hex(block.number)||!hex(receipt.blockNumber)||BigInt(block.number)!==BigInt(receipt.blockNumber)||!hex(finalized.number)||BigInt(finalized.number)<BigInt(block.number)||!hex(block.timestamp))throw Error('Not a canonical finalized payment');
 const time=Number(BigInt(block.timestamp))*1000;if(time<intent.createdAt||time>intent.expiresAt)throw Error('Payment outside quote; manual reconciliation required');
 const logs=(receipt.logs||[]).filter(l=>l.address?.toLowerCase()===TOKEN&&l.topics?.length===3&&l.topics[0]===TRANSFER&&l.topics[2]===topic(intent.deposit)&&l.topics[1]!==topic('0x'+'0'.repeat(40))&&!l.removed&&/^0x[0-9a-f]{64}$/i.test(l.data)&&hex(l.logIndex));
 if(logs.length!==1||BigInt(logs[0].data)!==BigInt(intent.amount))throw Error('Expected a single exact official SHEET transfer');
 return {provider:'sheet',externalId:CHAIN+':'+proof.hash.toLowerCase()+':'+BigInt(logs[0].logIndex).toString(),amount:intent.amount};
}
export function verifyPayPalCapture(intent,order,merchantId){
 // The order must be retrieved server-to-server using merchant OAuth, not supplied by the browser.
 if(intent.method!=='paypal'||!merchantId||order.id!==intent.providerOrder||order.status!=='COMPLETED'||order.purchase_units?.length!==1)throw Error('Unverified order');
 const unit=order.purchase_units[0],captures=unit.payments?.captures;
 if(unit.custom_id!==intent.id||unit.payee?.merchant_id!==merchantId||captures?.length!==1)throw Error('Order mismatch');
 const c=captures[0],value=c.amount?.value;
 if(c.status!=='COMPLETED'||c.amount?.currency_code!=='USD'||typeof value!=='string'||!/^\d+\.\d{2}$/.test(value)||BigInt(value.replace('.',''))!==BigInt(intent.cents)||typeof c.id!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(c.id))throw Error('Capture mismatch');
 return {provider:'paypal',externalId:c.id,amount:String(intent.cents)};
}
