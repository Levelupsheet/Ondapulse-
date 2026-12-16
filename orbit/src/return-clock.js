// Only foreground time counts. Delay departure by one painted frame at zero.
// No authority call is made by this clock. The owning visit handles that once.
export function returnClock(){
 let remaining=4000,last=null,zero=false,done=false;
 return (now,visible)=>{
  if(done)return null;
  if(last!==null)remaining=Math.max(0,remaining-Math.max(0,now-last));
  last=visible?now:null;
  if(!visible)return null;
  if(zero)done=true;
  zero=remaining===0;
  return {seconds:Math.ceil(remaining/1000),depart:done};
 };
}
