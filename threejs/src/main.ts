import * as T from 'three'

const scene = new T.Scene()
scene.background = new T.Color(0xbdd9e8)
const camera = new T.PerspectiveCamera(65,16/9,.05,1000)
const renderer = new T.WebGLRenderer({antialias:true})
document.body.append(renderer.domElement)
function resize(){
  camera.aspect = innerWidth/innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(innerWidth,innerHeight)
}
resize()
window.addEventListener('resize',resize)
const light = new T.DirectionalLight(0xffffff,2.2)
light.position.set(-3,6,4)
scene.add(light,new T.AmbientLight(0xffffff,1.8))

// Author in metres, +Z forward. Convert depth for Three.js.
const walls:T.Box3[] = []
function box(x:number,y:number,z:number,w:number,h:number,d:number,color:string){
  const mesh = new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshLambertMaterial({color:'#'+color}))
  mesh.position.set(x,y,-z)
  scene.add(mesh)
  if(y+h/2>.1) walls.push(new T.Box3().setFromCenterAndSize(mesh.position,new T.Vector3(w+.5,10,d+.5)))
}
box(0,-0.1,0,12,0.2,14,"DCE1DC")
box(0,1.6,7,12,3.2,0.2,"AEC3C5")
box(0,1.6,-7,12,3.2,0.2,"AEC3C5")
box(-6,1.6,0,0.2,3.2,14,"819DA5")
box(6,1.6,0,0.2,3.2,14,"819DA5")
box(-2,1.2,1,1.5,2.4,1.5,"EA633B")
box(2,0.6,2,1.2,1.2,1.2,"236978")
box(0,1.5,6.85,3,3,0.1,"174752")
box(0,2.9,6.75,2.6,0.12,0.1,"F4BC60")
box(0,0.006,-4,0.08,0.012,0.5,"31656B")
box(0,0.006,-3,0.08,0.012,0.5,"31656B")
box(0,0.006,-2,0.08,0.012,0.5,"31656B")
box(0,0.006,-1,0.08,0.012,0.5,"31656B")
box(0,0.006,0,0.08,0.012,0.5,"31656B")
box(0,0.006,1,0.08,0.012,0.5,"31656B")
box(0,0.006,2,0.08,0.012,0.5,"31656B")
box(0,0.006,3,0.08,0.012,0.5,"31656B")
box(0,0.006,4,0.08,0.012,0.5,"31656B")
box(0,0.006,5,0.08,0.012,0.5,"31656B")

const keys = new Set<string>()
function reset(){
  keys.clear()
  camera.position.set(0,1.6,5)
  camera.rotation.set(0,0,0,'YXZ')
}
reset()
window.onkeydown = e => e.code==='KeyR'?reset():keys.add(e.code)
window.onkeyup = e => keys.delete(e.code)
window.onblur = () => keys.clear()
renderer.domElement.onclick = () => renderer.domElement.requestPointerLock()
document.onmousemove = e => {
  if(!document.pointerLockElement) return
  camera.rotation.y -= e.movementX*.002
  camera.rotation.x = T.MathUtils.clamp(camera.rotation.x-e.movementY*.002,-1.48353,1.48353)
}
const down = (k:string)=>Number(keys.has('Key'+k))
let last = performance.now()
const delta = new T.Vector3(), up = new T.Vector3(0,1,0)
renderer.setAnimationLoop(now=>{
  delta.set(down('D')-down('A'),0,down('S')-down('W')).normalize()
    .applyAxisAngle(up,camera.rotation.y).multiplyScalar(3*Math.min(.05,(now-last)/1000))
  last=now
  for(const axis of ['x','z'] as const){
    const p=camera.position
    p[axis]+=delta[axis]
    if(walls.some(w=>w.containsPoint(p))) p[axis]-=delta[axis]
  }
  renderer.render(scene,camera)
})

