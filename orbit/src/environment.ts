import kestrel from '../assets/planet-kestrel.webp'
import cloud from '../assets/planet-vapor.webp'
import refinery from '../assets/planet-refinery.webp'
import {destination} from './destination.js'

const atlas:Record<string,{terrain:string,vapor:string,deck:string}>={
 'planet-kestrel':{terrain:kestrel,vapor:cloud,deck:refinery}
}
export const environment=Object.freeze({...destination,...atlas[destination.terrain]})
if(!environment.terrain||!environment.deck||!environment.vapor)throw Error('Missing planetary textures')
