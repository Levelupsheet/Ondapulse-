// Deterministic artwork keeps the fallback available offline and free of media licenses.
function paint(canvas){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  const scale=Math.min(devicePixelRatio || 1,1.5);
  if(canvas.width===Math.round(w*scale)&&canvas.height===Math.round(h*scale))return;
  canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
  const c=canvas.getContext('2d');
  if(!c)return;
  c.scale(scale,scale);
  let seed=19071;
  const rnd=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  const line=(points,color,width=1)=>{c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle=color;c.lineWidth=width;c.stroke();};
  const disk=(x,y,r,fill)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill();};
  const kind=canvas.dataset.scene;
  for(let i=0;i<(kind?105:550);i++)disk(rnd()*w,rnd()*h,rnd()*1.15+.15,'rgba(234,224,215,'+(rnd()*.65+.12)+')');
  if(!kind)return;
  c.translate(w*.5,h*.47);
  const k=Math.min(w/400,h/158);c.scale(k,k);
  if(kind==='onda'){
    for(let i=0;i<25;i++){
      const wave=[];
      for(let x=-280;x<=280;x+=4)wave.push([x,16*Math.sin(x/41+i*.09)+22*Math.cos(x/100+i*.09)+i*2.3-28]);
      line(wave,'rgba(68,241,226,'+(.25+i*.016)+')');
    }
  }else if(kind==='cheat'){
    c.shadowColor='#ffab40';c.shadowBlur=12;
    for(let i=0;i<80;i++)disk(rnd()*400-200,rnd()*155-78,rnd()*1.6,'#e39947');
    c.rotate(.33);line([[0,-63],[5,22],[0,32],[-5,22],[0,-63]],'#ffde8b',2);
    line([[-22,28],[0,21],[22,28]],'#ffc568',5);line([[0,25],[0,57]],'#e6a84c',6);disk(0,58,5,'#fee4a3');
  }else if(kind==='abyss'){
    const glow=c.createRadialGradient(-28,-14,2,0,0,56);glow.addColorStop(0,'#ccb6ff');glow.addColorStop(.58,'#574290');glow.addColorStop(1,'#100f22');
    disk(0,0,47,glow);c.rotate(-.24);
    for(let i=0;i<460;i++){const a=rnd()*Math.PI*2,r=62+rnd()*52,x=r*Math.cos(a),y=r*.23*Math.sin(a);if(y<0&&x*x+y*y<2209)continue;disk(x,y,rnd()*1.4+.4,'#b89ae1');}
  }else if(kind==='ascension'){
    const planet=c.createRadialGradient(-35,44,5,0,100,115);
    planet.addColorStop(0,'#bddbff');planet.addColorStop(.4,'#526793');planet.addColorStop(1,'#12172d');
    disk(0,110,113,planet);
    line([[-45,5],[0,-30],[43,7],[5,-3],[0,8],[-5,-3],[-45,5]],'#ae96ff',3);
  }else if(kind==='quantum'){
    for(let i=0;i<8;i++){
      const r=12+i*i*2.8,x=45-i*7;
      c.beginPath();c.ellipse(x,0,r,r*.68,-.35,0,Math.PI*2);
      c.strokeStyle=i%2?'#93ecf5':'#ae96ff';c.lineWidth=1+i*.18;c.stroke();
    }
  }else{
    c.shadowColor='#ff681d';c.shadowBlur=12;
    const outline=[[-71,20],[-57,-26],[-42,-34],[-21,-31],[-12,-25],[12,-25],[21,-31],[42,-34],[57,-26],[71,20],[69,34],[58,39],[33,15],[-33,15],[-58,39],[-69,34],[-71,20]];
    line(outline,'#ff914e',3);line([[-46,-9],[-26,-9]],'#ffd3a0',3);line([[-36,-19],[-36,1]],'#ffd3a0',3);disk(35,-13,3,'#ffb070');disk(45,-5,3,'#ffb070');
  }
}
export function drawScenes(){document.querySelectorAll('canvas:not(.orbital-space)').forEach(paint);}
