import test from 'node:test'
import assert from 'node:assert/strict'
import {desktopClass,deskFraming,coverage,pixelCeiling,sunShadow,PHONE,WIDEST} from '../src/ground-desk.js'

const rad=Math.PI/180
const across=(fov,aspect)=>2*Math.atan(Math.tan(fov*rad/2)*aspect)/rad

test('desktop class: a wide window with a fine pointer; phones, tablets and narrow windows are not',()=>{
 for(const [w,h] of [[1920,1080],[2560,1080],[1680,1050],[3840,1080],[1366,768],[1280,720],[960,540]])assert(desktopClass(w,h,true),w+'x'+h)
 for(const [w,h] of [[390,844],[844,390],[932,430],[1024,1366],[800,600],[900,1000],[1100,900]])assert(!desktopClass(w,h,true),w+'x'+h)
 // A touch screen of any size keeps the phone's presentation.
 for(const [w,h] of [[1920,1080],[1366,1024],[844,390]])assert(!desktopClass(w,h,false),w+'x'+h)
})

test('desktop framing: further back, lower and wider than the phone at every shape',()=>{
 for(const aspect of [16/10,16/9,21/9,2560/1080,32/9]){
  // Against the phone's framing in a window of the same shape.
  const f=deskFraming(aspect),c=coverage(f,aspect),phone=coverage(PHONE,aspect)
  assert(f.distance>PHONE.distance*1.5,'longer boom');assert(c.angle<phone.angle-5,'lower angle '+c.angle+' < '+phone.angle)
  assert(c.across>phone.across*1.5,'wider at the pilot: '+c.across+' m against '+phone.across)
  assert(c.horizon,'the horizon is in the picture');assert(f.fog<1,'longer sight lines')
  assert(c.pilot>.08&&c.pilot<.3,'the pilot still reads: '+c.pilot)
  // Never stretched: the picture across stays inside the limit.
  assert(across(f.fov,aspect)<=WIDEST+1e-6,aspect+' is '+across(f.fov,aspect)+'°')
 }
})

test('ultrawide: the lens narrows and the camera pulls back by as much, so nothing is stretched or cropped',()=>{
 const wide=deskFraming(16/9),ultra=deskFraming(32/9),between=deskFraming(21/9)
 assert.equal(wide.fov,50);assert.equal(wide.pull,1);assert.equal(deskFraming(16/10).fov,50)
 assert(ultra.fov<between.fov&&between.fov<=wide.fov)
 assert(ultra.pull>1.3&&ultra.pull<1.6)
 // The pilot is the same size on screen and the height above the ground rises with the boom.
 assert(Math.abs(coverage(ultra,32/9).pilot-coverage(wide,16/9).pilot)<.01)
 assert(Math.abs(ultra.height/ultra.distance-wide.height/wide.distance)<1e-9)
 // More of the world, both ways.
 assert(coverage(ultra,32/9).across>coverage(wide,16/9).across*1.9)
 // Continuous through the switch: no jump while a window is dragged wider.
 let last=deskFraming(1.3)
 for(let a=1.31;a<4;a+=.01){const f=deskFraming(a);assert(Math.abs(f.distance-last.distance)<.12&&Math.abs(f.fov-last.fov)<.5,'at '+a);last=f}
})

test('picture and shadows: the desktop gets more only where the tier allows',()=>{
 assert.equal(pixelCeiling(false,3),2560000);assert.equal(pixelCeiling(true,1),2560000);assert.equal(pixelCeiling(true,0),2560000)
 assert.equal(pixelCeiling(true,2),2560*1440);assert.equal(pixelCeiling(true,3),2560*1440)
 assert.deepEqual(sunShadow(false,false),{size:1024,across:15,along:14});assert.deepEqual(sunShadow(false,true),{size:2048,across:15,along:14})
 const d=sunShadow(true,false),u=sunShadow(true,true)
 assert.equal(d.size,2048);assert.equal(u.size,4096);assert(d.across>15&&d.along>14)
 // No coarser on the ground than the phone's map, though it reaches further.
 assert(d.across*2/d.size<=15*2/1024)
})
