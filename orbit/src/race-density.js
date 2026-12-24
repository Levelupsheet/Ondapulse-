// Keep mobile text at native CSS resolution. Budget the 3D layer separately,
// including after rotation, and keep overload relief for slower devices.
export function raceDensity(tier,width,height,dpr,scale=1){
 const cap=[370000,810000,1300000,1850000][tier]
 const max=[1,1.68,2.12,3][tier]
 const budget=Math.sqrt(cap/Math.max(1,width*height))
 return Math.min(dpr,budget,Math.max(tier===0?.74:1,Math.min(budget,max,dpr)*scale))
}
