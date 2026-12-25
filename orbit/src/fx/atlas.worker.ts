// The effect kit's sprite sheet is computed pixel by pixel (core.js, paintAtlas): about 85 ms of
// arithmetic on a desktop. A world that is built while another game is on screen asks for it here.
import {paintAtlas} from './core.js'

self.onmessage=({data:cell}:MessageEvent<number>)=>{
 try{
  const pixels=paintAtlas(cell)
  self.postMessage(pixels,{transfer:[pixels.buffer]})
 }catch(error){self.postMessage({error:String(error)})}
}
