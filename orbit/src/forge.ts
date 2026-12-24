// Sculpt each articulating part in local coordinates. A single vertex-painted
// buffer per joint keeps material changes out of the render loop.
import {casting} from './foundry'
import reactor from './foundry/reactor.bin?url&inline'
import {plating} from './plating'
import * as T from 'three/webgpu'

type Coating=Pick<T.MeshStandardMaterial,'normalMap'|'roughnessMap'>
type Coord = [number, number, number]
const v = (xyz: Coord) => new T.Vector3(...xyz)
const graphite = 0x11151b
const iron = 0x526271
const gold = 0x986d48
const ivory = 0xd6d9d3
const hot = 0xff491b
const frost = 0x51ffff
const tau = Math.PI * 2
const sphere = new T.SphereGeometry(1, 12, 8)
const smallSphere = new T.SphereGeometry(1, 7, 5)
// Patina follows object coordinates, so it stays attached to each moving joint.
function weathering(p: T.Vector3, normal: T.Vector3) {
  const grooves = Math.sin(p.y*71+p.x*20+p.z*16)
  const wear = Math.sin(p.x*319+p.y*219+p.z*143)*.22
  return .77 + .27*normal.y + wear + (grooves<-.65 ? -.23 : .03)
}
const shapes = new Map<string, T.CylinderGeometry>()

function tube(sides: number, taper: number) {
  const key = sides + '/' + taper
  if (!shapes.has(key)) shapes.set(key, new T.CylinderGeometry(taper, 1, 1, sides))
  return shapes.get(key)!
}

// Chamfered armor die, reused by all suits. Flat normals catch the rim light.
const die=new T.ExtrudeGeometry(new T.Shape([
  [-.61,-.85],[.61,-.85],[.85,-.5],[.85,.55],[.51,.85],
  [-.51,.85],[-.85,.55],[-.85,-.5]
].map(([x,y])=>new T.Vector2(x,y))),{
  depth:1.48, bevelThickness:.26, bevelSize:.15, bevelSegments:1
}).translate(0,0,-.74)
die.setIndex(Array.from({length:die.attributes.position.count},(_,i)=>i))

export class Forge {
  constructor(private compact=false){}
  private xyz: number[] = []
  private colors: number[] = []
  private normals: number[] = []
  private indices: number[] = []

  private stamp(geometry: T.BufferGeometry, color: number, center: T.Vector3,
                size: T.Vector3, rotation = new T.Quaternion(), lit = false) {
    const paint = new T.Color(color)
    const pos = geometry.getAttribute('position')
    const normal = geometry.getAttribute('normal')
    const start = this.xyz.length / 3
    const matrix = new T.Matrix4().compose(center, rotation, size)
    const norm = new T.Matrix3().getNormalMatrix(matrix)
    const p = new T.Vector3()
    const point = new T.Vector3()
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(matrix)
      point.copy(p)
      this.xyz.push(p.x, p.y, p.z)
      p.fromBufferAttribute(normal, i).applyNormalMatrix(norm)
      this.normals.push(p.x, p.y, p.z)
      const light = lit ? 6 : weathering(point,p)
      this.colors.push(paint.r * light, paint.g * light, paint.b * light)
    }
    for (const index of geometry.index!.array) this.indices.push(start + index)
  }

  plate(c:number, center:Coord, radius:Coord, roll=0, pitch=0, lit=false) {
    this.stamp(die,c,v(center),v(radius),
      new T.Quaternion().setFromEuler(new T.Euler(pitch,0,roll)),lit)
  }

  oval(c: number, center: Coord, radius: Coord, roll = 0, pitch = 0, lit = false) {
    this.stamp(this.compact ? smallSphere : sphere, c, v(center), v(radius),
      new T.Quaternion().setFromEuler(new T.Euler(pitch, 0, roll)), lit)
  }

  link(c: number, a: Coord, b: Coord, width: number, end = .75, depth = 1, lit = false) {
    const direction = v(b).sub(v(a))
    const length = direction.length()
    if (length < .0001) return
    this.stamp(tube(8, end), c, v(a).lerp(v(b), .5),
      new T.Vector3(width, length, width * depth),
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), direction.normalize()), lit)
  }

  shard(c: number, center: Coord, size: Coord, angle: number) {
    const g=new T.DodecahedronGeometry(1,!this.compact&&size[0]>1.35?1:0)
    const positions=g.getAttribute('position')
    for(let j=0;j<positions.count;j++){
      const x=positions.getX(j), y=positions.getY(j), z=positions.getZ(j)
      const f=.95+.23*Math.cos(x*3+y*5-z*9)
      positions.setXYZ(j,x*f+.29*y,y*f,z*f)
    }
    g.computeVertexNormals()
    g.setIndex(Array.from({length:positions.count},(_,index)=>index))
    this.stamp(g,c,v(center),v(size),new T.Quaternion().setFromEuler(new T.Euler(.23,angle,.46)))
    g.dispose()
  }
  hoop(c: number, center: Coord, radius: number, thickness: number, pitch = 0, lit = false) {
    const shape = new T.TorusGeometry(radius, thickness, this.compact?4:5, this.compact?18:36)
    this.stamp(shape, c, v(center), new T.Vector3(1,1,1),
      new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0), pitch), lit)
    shape.dispose()
  }

  // Decode Blender meshes once per actor, merging into its existing draw.
  armour(kind:string,palette:number[]){
    const raw=Uint8Array.from(atob(plating[kind]),c=>c.charCodeAt(0))
    const view=new DataView(raw.buffer),count=view.getUint16(0,true),base=this.xyz.length/3
    const paints=palette.map((value,i)=>new T.Color(value).multiplyScalar(i===3?5:1))
    let at=2
    for(let i=0;i<count;i++,at+=10){
      for(let j=0;j<3;j++){
        this.xyz.push(view.getInt16(at+2*j,true)/4096)
        this.normals.push(view.getInt8(at+6+j)/127)
      }
      const c=paints[raw[at+9]]
      this.colors.push(c.r,c.g,c.b)
    }
    for(;at<raw.length;at+=2)this.indices.push(base+view.getUint16(at,true))
  }
  mount(mesh:T.BufferGeometry,x=0,y=0,z=0,s=1){
    const offset=this.xyz.length/3
    const {position,normal,color}=mesh.attributes
    for(let i=0;i<position.count;i++){
      this.xyz.push(x+s*position.getX(i),y+s*position.getY(i),z+s*position.getZ(i))
      this.normals.push(normal.getX(i),normal.getY(i),normal.getZ(i))
      this.colors.push(color.getX(i),color.getY(i),color.getZ(i))
    }
    for(const index of mesh.index!.array)this.indices.push(offset+index)
  }
  build(parent: T.Object3D, material: T.Material) {
    // Only stationary world-space geometry can bake this light. Actors always
    // keep live normals so that highlights move across the joints.
    if(material instanceof T.MeshBasicMaterial){
      const sun=new T.Vector3(-9,10,-8).normalize(),rim=new T.Vector3(4,3,8).normalize()
      const n=new T.Vector3()
      for(let j=0;j<this.normals.length;j+=3){
        n.fromArray(this.normals,j)
        const key=Math.max(0,n.dot(sun)),edge=Math.max(0,n.dot(rim))
        this.colors[j]*=.085+key+.097*edge
        this.colors[j+1]*=.11+.78*key+.33*edge
        this.colors[j+2]*=.135+.61*key+.418*edge
      }
    }
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3))
    geometry.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    // Project brushed metal in joint space. Using a continuous oblique
    // projection avoids UV jumps on the rounded edges of the armour.
    if(material instanceof T.MeshStandardMaterial&&material.normalMap){
      const uv=new Float32Array(this.xyz.length*2/3)
      for(let i=0,j=0;i<this.xyz.length;i+=3){
        uv[j++]=this.xyz[i]+this.xyz[i+2]*.53
        uv[j++]=this.xyz[i+1]-this.xyz[i+2]*.67
      }
      geometry.setAttribute('uv',new T.BufferAttribute(uv,2))
    }
    geometry.setIndex(this.indices)
    const mesh = new T.Mesh(geometry, material)
    parent.add(mesh)
    return mesh
  }
}

export type Livery={trim:number,enamel:number,energy:number,plate:number,accent:number}
export function createSuit(root: T.Group, role: 'pilot'|'guard'|'elite'|'marshal', compact=false, coat?:Coating, livery?:Livery) {
  const hero = role === 'pilot'
  const trim = role === "marshal" ? 0x9aebff : hero ? livery?.trim??gold : 0xc46227
  const enamel = role === "marshal" ? 0x4263ab : hero ? livery?.enamel??ivory : role === 'guard' ? 0x982819 : 0xce4623
  const energy = role === "marshal" ? frost : hero ? livery?.energy??frost : hot
  const material = new T.MeshStandardMaterial({vertexColors:true, metalness:.48, roughness:.29})
  if(coat){Object.assign(material,coat);material.roughness*=1.34;material.normalScale.setScalar(.24)}
  const body = new Forge(compact)
  // Flexible seals under a segmented breastplate, cowl and split spinal reactor.
  body.oval(graphite,[0,1.29,0],[.31,.5,.22])
  body.link(iron,[0,1.22,0],[0,1.62,.025],.27,1.42,.68)
  for (let i=0; i<4; i++) {
    body.oval(i===0?trim:iron,[0,1.02+.095*i,0],[.28,.067,.197])
  }
  body.oval(graphite,[0,1.72,0],[.36,.12,.27])
  if(!hero&&role!=='marshal')body.plate(enamel,[0,1.925,.05],[.217,.237,.223],0,.15)
  body.plate(graphite,[0,1.938,-.15],[.166,.115,.062])
  body.plate(energy,[0,1.978,-.218],[.103,.011,.008],0,0,true)
  body.oval(0x071722,[0,1.93,.167],[.22,.153,.178])
  if(!hero&&role!=='marshal')body.oval(energy,[0,1.956,.32],[.159,.026,.032],0,0,true)
  body.link(graphite,[0,1.15,-.198],[0,1.73,-.22],.176,1.16,.75)
  body.plate(iron,[0,1.405,-.294],[.197,.308,.117],0,-.1)
  body.plate(graphite,[0,1.43,-.405],[.129,.238,.04],0,-.1)
  for(let j=0;j<6;j++)
    body.plate(energy,[0,1.29+j*.056,-.444-j*.006],[.066,.014,.012],0,-.1,true)
  for (const s of [-1,1]) {
    body.oval(enamel,[s*.181,1.54,.15],[.197,.231,.11],-s*.42)
    body.oval(trim,[s*.217,1.91,.045],[.048,.125,.135])
    body.link(iron,[s*.066,2.136,.01],[s*.142,1.806,-.16],.043)
    body.link(trim,[s*.2,1.26,-.254],[s*.21,1.77,-.31],.06)
    body.link(enamel,[s*.184,1.11,-.07],[s*.327,.84,-.173],.137,.74,.63)
    const shoulder: Coord = [s*.41,1.58,.038]
    const elbow: Coord = [s*.485,1.2,.183]
    const fist: Coord = [s*.216,1.43,.566]
    body.link(graphite,shoulder,elbow,.145)
    body.plate(iron,shoulder,[.185,.195,.222],s*.42)
    body.plate(enamel,[s*.454,1.644,.02],[.191,.152,.261],-s*.39)
    body.plate(graphite,[s*.458,1.63,-.234],[.124,.071,.016],-s*.39)
    body.plate(energy,[s*.458,1.63,-.251],[.083,.012,.008],-s*.39,0,true)
    body.plate(enamel,[s*.225,1.53,-.31],[.068,.226,.087],-s*.22)
    body.plate(iron,[s*.22,1.06,-.184],[.103,.096,.086],-s*.14)
    body.plate(trim,[s*.495,1.604,.014],[.19,.031,.272],-s*.39)
    body.link(iron,elbow,fist,.139)
    body.oval(graphite,fist,[.125,.122,.14])
    body.link(enamel,elbow,[s*.33,1.35,.394],.159)
    // Overlapping ceramic scales over the suit's flexible shoulder seals.
    if(hero||role==='marshal'){
      const cap=role==='marshal'?0x619be6:0x254675
      for(let j=0;j<(compact?3:5);j++){
        const x=s*(.52+j*.029),y=1.62-j*.068
        body.plate(cap,[x,y,.016],[.105,.059,.213-j*.015],-s*.38)
        body.plate(j===1?energy:trim,[x,y,-.20+j*.015],[.096,.009,.02],-s*.38,0,j===1)
      }
      body.plate(cap,[s*.245,1.43,-.355],[.086,.243,.094],s*.13)
      body.oval(iron,[s*.245,1.62,-.45],[.084,.084,.032])
      if(!hero)body.hoop(energy,[s*.245,1.62,-.475],.052,.012,0,true)
      body.plate(graphite,[s*.219,1.95,.1],[.052,.099,.126])
      body.link(energy,[s*.226,1.97,.086],[s*.136,1.97,.315],.016,.78,1,true)
      body.plate(iron,[s*.178,1.35,.206],[.161,.099,.048],s*.24)
      for(let j=0;j<3;j++)body.plate(cap,[s*.15,1.09+j*.066,.202],[.134,.035,.077],s*.24)
    }
    if (!hero) {
      body.link(iron,[s*.4,1.69,-.1],[s*.77,2.21,-.45],.134,0)
      body.link(hot,[s*.21,1.88,0],[s*.32,2.33,-.25],.065,0,1,true)
    }
  }
  body.link(iron,[.19,1.5,.26],[.145,1.53,1.21],.148,.66)
  body.link(trim,[.152,1.53,.93],[.145,1.53,1.18],.125,1)
  body.link(energy,[.145,1.53,1.18],[.145,1.53,1.28],.079,1,1,true)
  if(hero){
    // Distinct silhouette from the follow camera. All panels share the torso draw.
    for(const s of [-1,1]){
      body.plate(enamel,[s*.183,1.47,-.403],[.047,.246,.052],-s*.12)
      body.plate(trim,[s*.184,1.55,-.461],[.032,.085,.016],-s*.12)
      body.link(iron,[s*.265,1.64,-.25],[s*.244,1.1,-.27],.036)
      for(let j=0;j<3;j++)
        body.plate(graphite,[s*(.396+.049*j),1.713,-.113],[.013,.036,.116],-s*.42)
      body.plate(energy,[s*.188,1.94,-.135],[.02,.052,.02],0,0,true)
    }
    body.plate(iron,[0,2.142,.01],[.089,.025,.169])
    body.plate(trim,[0,1.71,-.266],[.174,.035,.035])
    body.link(graphite,[-.27,1.56,-.253],[-.31,2.04,-.32],.022)
    body.oval(energy,[-.31,2.04,-.32],[.022,.025,.022],0,0,true)
  }
  if(hero||role==='marshal')body.armour(role,[hero?livery?.plate??0x9db9ca:0x344b79,0x061428,hero?livery?.accent??0xcd9255:0xb8def1,energy])
  if(hero){
    const pack=casting(reactor,0x38679e,livery?.energy??0x5efbff)
    body.mount(pack);pack.dispose()
  }
  const torso=body.build(root,material)
  const limbs = [-1,1].map(side => {
    const upper = new Forge(compact), lower = new Forge(compact)
    upper.link(graphite,[0,.04,0],[side*.05,-.436,.075],.166)
    upper.link(iron,[0,-.12,.02],[side*.05,-.391,.068],.168,.81)
    lower.oval(trim,[0,0,.059],[.131,.135,.125])
    lower.link(enamel,[0,-.07,0],[0,-.39,-.085],.151,.64)
    lower.plate(graphite,[0,-.424,.006],[.125,.108,.215])
    lower.plate(iron,[0,-.188,-.129],[.09,.154,.054],0,.22)
    lower.plate(trim,[0,-.36,-.094],[.125,.034,.122])
    if(hero||role==='marshal'){
      // Overlapping thigh guards, patella, actuator and a divided toe cap.
      upper.plate(enamel,[side*.125,-.205,.064],[.108,.181,.14],side*.11,.17)
      upper.link(trim,[side*.18,-.19,-.04],[side*.17,-.34,-.015],.024)
      lower.plate(graphite,[0,-.012,.103],[.147,.164,.111],0,.12)
      lower.plate(enamel,[0,-.03,.162],[.122,.132,.094],0,.28)
      lower.plate(trim,[0,-.008,.244],[.088,.018,.012])
      lower.link(iron,[side*.128,-.105,-.052],[side*.085,-.327,-.152],.041,.64)
      lower.plate(energy,[side*.046,-.215,-.175],[.013,.073,.015],0,.21,true)
      lower.plate(enamel,[0,-.402,.106],[.13,.063,.132],0,.28)
      lower.plate(graphite,[0,-.494,-.021],[.13,.034,.222])
    }
    const hip = upper.build(root,material)
    hip.position.set(side*.157,.976,0)
    const knee = lower.build(hip,material)
    knee.position.set(side*.05,-.437,.075)
    return {hip,knee,side}
  })
  // A double tail trails behind the pilot, clear of the reticle.
  const mantle = new Forge(compact)
  for (const side of [-1,1]) {
    if(hero)continue
    mantle.link(hero?0x177576:0x570e18,[side*.18,1.51,-.15],[side*.31,.45,-.7],.136,1.19,.28)
    mantle.link(trim,[side*.235,1.33,-.25],[side*.443,.45,-.7],.018,.83)
  }
  const cloak = hero?new T.Group():mantle.build(root,material)
  let blend=0,phase=0,lastPose=0
  return (seconds:number,movement:number,recoil=0,heavy=false,dodge=0,hit=0,motion=true)=>{
    // Preserve stride phase at stop/start and damp in seconds across 30–120 Hz.
    const dt=Math.min(.1,Math.max(0,seconds-lastPose))
    lastPose=seconds
    blend+=(Math.min(1,movement)-blend)*(1-Math.exp(-dt*15))
    phase=(phase+dt*(heavy?10.6:12.2)*Math.sqrt(blend))%tau
    const cycle=Math.sin(phase),lift=Math.cos(phase)
    const run=blend*(1-.85*dodge)
    const brace=dodge*.34+hit*.14
    for (const {hip,knee,side} of limbs) {
      const swing=side*cycle
      hip.rotation.x=-.14+swing*.58*run-brace
      knee.rotation.x=.14+Math.max(0,side*lift)*.62*run+brace*1.75
      hip.position.y=.976-.108*dodge-.04*hit
    }
    cloak.rotation.x=(motion?.07*Math.sin(seconds*6):0)-.22*run
    const kick=motion?recoil*(heavy?.065:.098):0
    const lean=.087*run+.32*dodge-.18*hit-kick
    // The combined armour mesh is authored at ground origin. Compensate
    // its translation to rotate around the belt and keep the hips joined.
    const sway=motion?.036*run*cycle:0
    const bob=motion?.014*Math.sin(seconds*3)+.045*run*cycle*cycle:0
    torso.rotation.set(lean,.048*run*cycle,-sway+hit*.105)
    torso.position.set(Math.sin(torso.rotation.z),1-Math.cos(lean)+bob-.108*dodge-.04*hit,-Math.sin(lean)-kick*.38)
    torso.scale.x=heavy?1.24:1
  }
}

export function createKeeper(root: T.Group, major: boolean, compact=false, coat?:Coating, volcanic=false) {
  const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.37,metalness:.49})
  if(coat){Object.assign(metal,coat);metal.roughness*=1.34;metal.normalScale.setScalar(.24)}
  const head=new Forge(compact)
  head.oval(graphite,[0,1.53,-.15],[1.12,1.06,1.26])
  for(let i=0;i<6;i++){
    const radius=1.05-i*.089
    head.oval(i%2?0x45281e:0x592b1d,[0,1.8,-.21-i*.214],[radius,.91-i*.072,.69],0,.36)
    head.link(gold,[0,2.45-i*.04,-.11-i*.25],[0,2.86-i*.06,-.5-i*.29],.16,0)
  }
  for(const s of [-1,1]) {
    head.oval(iron,[s*.63,1.52,.44],[.42,.81,.62],-s*.4)
    for(let i=0;i<4;i++){
      head.link(i===1?gold:0xae4324,[s*(.55+i*.062),1.88,.27-i*.31],
        [s*(1.1+i*.19),2.97+i*.21,-.66-i*.38],.28,0)
      head.link(iron,[s*(.41+i*.118),1.55,.78-i*.11],
        [s*(.22+i*.19),.39,1.45-i*.07],.166,0)
    }
    head.link(hot,[s*.38,2.01,.99],[s*.9,2.21,.74],.074,.27,1,true)
  }
  head.oval(0x360a0a,[0,1.72,.96],[.62,.61,.39])
  head.hoop(gold,[0,1.72,1.09],.614,.09,-.41)
  head.oval(hot,[0,1.77,1.27],[.399,.435,.23],0,-.42,true)
  head.oval(0xffeec5,[0,1.84,1.454],[.108,.327,.08],0,-.42,true)
  for(const side of [-1,1]){
    for(let i=0;i<7;i++){
      const z=.69-i*.29
      head.shard(i%2?0x604130:0x4c3d39,[side*(.84+.09*Math.sin(i)),2.1-i*.033,z],[.32,.49,.35],side*.42)
      head.link(0x927051,[side*.57,2.34,z],[side*1.19,2.68+(i%3)*.21,z-.57],.125,.03)
    }
    head.link(iron,[side*.41,1.68,1.03],[side*.71,.91,1.96],.177,.23)
    head.link(gold,[side*.71,.91,1.96],[side*.42,.58,1.76],.065,.02)
  }
  if(major){
    head.armour('keeper',volcanic?[0x5f160c,0x401c2b,0xe95e16,0xffcd31]:[0x423546,0x152036,0xb36b43,hot])
    if(volcanic)for(let j=-3;j<=3;j++){
      const x=j*.32,y=2.72-.14*Math.abs(j)
      head.shard(0x701e13,[x,y,-.45],[.24,1.55-Math.abs(j)*.22,.38],-j*.21)
      head.link(0xffb940,[x,y,.01],[x*1.45,y+.83,-.24],.064,.01)
    }
  }
  const shell=head.build(root,metal)
  const legs: {limb:T.Mesh,phase:number}[]=[]
  for(const s of [-1,1])for(let j=0;j<3;j++){
    const arm=new Forge(compact), f=j-1
    const joint:Coord=[s*(1.98-Math.abs(f)*.37),1.98+.2*j,1.47*f]
    const end:Coord=[s*(2.56-Math.abs(f)*.39),.04,2.24*f]
    arm.link(graphite,[s*.68,1.43,f*.62],joint,.28)
    arm.link(0xa4381a,[s*.9,1.54,f*.83],joint,.268,.81,.73)
    arm.shard(0x65554b,joint,[.39,.401,.32],s*.62)
    arm.link(0x6c5848,joint,[s*2.49,2.65,1.95*f],.176,.01)
    for(const dy of [.22,.42,.62,.82]){
      const at:Coord=[joint[0]*(1-dy)+end[0]*dy, joint[1]*(1-dy)+end[1]*dy,joint[2]*(1-dy)+end[2]*dy]
      arm.shard(0x635041,at,[.19,.28,.156],dy)
    }
    arm.link(iron,joint,end,.226,.065)
    arm.link(0x803919,joint,[s*2.47,1.27,1.9*f],.224,.72,.66)
    arm.link(hot,[joint[0],joint[1]+.14,joint[2]],[s*2.36,1.56,1.73*f],.05,.38,1,true)
    legs.push({limb:arm.build(root,metal),phase:j*2.17+s*1.47})
  }
  const gate=new Forge(compact)
  if(major){
    gate.hoop(gold,[0,0,0],1.62,.067)
    gate.hoop(hot,[0,0,0],1.49,.026,0,true)
    for(let i=0;i<24;i++){
      const a=i*tau/24
      gate.link(i%3?gold:hot,[1.56*Math.cos(a),1.56*Math.sin(a),0],
        [1.86*Math.cos(a),1.86*Math.sin(a),0],.05,.45,1,i%3===0)
    }
  }
  const crown=major?gate.build(root,metal):null
  if(crown)crown.position.set(0,2.24,-1.04)
  let angle=0,previous=0,brace=0
  return (seconds:number,phase:number,ticksLeft:number,motion=true)=>{
    const dt=Math.min(.1,Math.max(0,seconds-previous))
    previous=seconds
    const winding=ticksLeft>0
    const load=winding?1-Math.min(1,ticksLeft/31):0
    // Plant the legs and lower the carapace during the server telegraph.
    // Release on its expiry, without changing size or the projected target.
    brace+=((winding?.24+.76*load:0)-brace)*(1-Math.exp(-dt*(winding?11:24)))
    shell.position.y=motion?.075*Math.sin(seconds*4)*(1-brace)-.22*brace:0
    if(crown){
      if(motion)angle=(angle+dt*((phase===1?.27:.84)+brace*1.6))%tau
      crown.rotation.set(-.61+(motion?.39*brace:0),0,angle)
      crown.scale.setScalar((phase===2?1.23:1)*(1+(motion?.08*brace:0)))
    }
    for(const {limb,phase:offset} of legs){
      limb.rotation.y=motion?.078*Math.sin(seconds*5+offset)*(1-brace):0
      limb.position.y=motion?.15*Math.max(0,Math.cos(seconds*5+offset))*(1-brace):0
    }
  }
}
