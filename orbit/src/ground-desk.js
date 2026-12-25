// The desktop presentation of the ground, as numbers (directive V2.0 J-2, J-6): when a window is
// desktop-class, and how the third-person camera frames the pilot there. Pure, so `node --test`
// covers it. The rules are untouched: ranges, speeds and warnings are the same on every device;
// only what the camera shows around them differs.

/** A desktop-class window: a fine pointer and a wide picture. A phone, a tablet and a narrow
 *  desktop window keep the phone's presentation. @param {number} width @param {number} height @param {boolean} fine */
export const desktopClass=(width,height,fine)=>!!fine&&width>=960&&height>=540&&width/height>=1.3

const rad=Math.PI/180
/** The widest the picture may be across before its edges stretch (degrees). */
export const WIDEST=98
/** The phone's third-person framing in landscape (chase.ts, outpost.ts), for comparison. */
export const PHONE=Object.freeze({fov:55,distance:5.85,height:4,side:.65,drop:.168,eye:1.05})
const BASE=Object.freeze({fov:50,distance:10.5,height:5.4,side:.45,drop:.12})

/** The desktop framing for a window of this shape: a longer boom from a lower angle than the
 *  phone's. Up to 16:9 the lens is fixed. Wider than that the lens narrows so the picture across
 *  never passes `WIDEST` degrees, and the camera pulls back by as much, so the pilot stays the same
 *  height on screen and the extra width is more of the world, not a stretched one.
 *  `fov` is vertical, degrees; `distance` and `height` metres behind and above the pilot; `side`
 *  the shoulder offset; `drop` how far below the pilot's eye line the lens points (radians);
 *  `fog` scales the ground fog (longer sight lines).
 *  @param {number} aspect */
export function deskFraming(aspect){
 const limit=2*Math.atan(Math.tan(WIDEST*rad/2)/Math.max(.1,aspect))/rad
 const fov=Math.min(BASE.fov,limit),pull=Math.tan(BASE.fov*rad/2)/Math.tan(fov*rad/2)
 return {fov,distance:BASE.distance*pull,height:BASE.height*pull,side:BASE.side,drop:BASE.drop,fog:.8,pull}
}
/** What a framing shows on flat ground, for tests and for the report: the picture's width across
 *  at the pilot (m), how far behind the pilot the ground is still in the picture (m), the camera's
 *  angle above the ground (degrees) and the pilot's height as a fraction of the picture.
 *  @param {{fov:number,distance:number,height:number,drop:number}} f @param {number} aspect */
export function coverage(f,aspect,eye=PHONE.eye){
 const slant=Math.hypot(f.distance,f.height-eye),half=Math.tan(f.fov*rad/2)
 const centre=Math.atan2(f.height-eye,f.distance)-f.drop,bottom=centre+f.fov*rad/2,top=centre-f.fov*rad/2
 return {across:2*slant*half*aspect,behind:f.distance-f.height/Math.tan(bottom),angle:Math.atan2(f.height,f.distance)/rad,
  horizon:top<0,ahead:top>0?f.height/Math.tan(top)-f.distance:Infinity,pilot:1.9/(2*slant*half)}
}
/** The drawing buffer's pixel ceiling: native up to 2560×1440 on a desktop at High or Ultra
 *  (directive 5.5), the shared 2.56 megapixels otherwise. @param {boolean} desk @param {number} tier */
export const pixelCeiling=(desk,tier)=>desk&&tier>=2?3686400:2560000
/** Shadow map for the sun on the ground: its size in texels and how far from the pilot it reaches
 *  across and along the lane (m). The desktop's longer view needs both larger.
 *  @param {boolean} desk @param {boolean} ultra */
export const sunShadow=(desk,ultra)=>desk?{size:ultra?4096:2048,across:21,along:24}:{size:ultra?2048:1024,across:15,along:14}
