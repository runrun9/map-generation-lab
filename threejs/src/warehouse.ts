import * as T from 'three'

// Geometry and flight use survey coordinates (east, elevation, depth).
const renderer = new T.WebGLRenderer({ antialias:true, powerPreference:'high-performance' })
const canvas = renderer.domElement
document.body.appendChild(canvas)
Object.assign(canvas.style,{display:'block', position:'fixed', inset:'0', width:'100%', height:'100%'})
const scene = new T.Scene()
const camera = new T.PerspectiveCamera(70,1,.035,90)
function resize(){
  renderer.setPixelRatio(Math.min(2, Math.sqrt(3840*2160/Math.max(1,innerWidth*innerHeight)),4096/Math.max(innerWidth,innerHeight)))
  renderer.setSize(innerWidth,innerHeight,false)
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix()
}
resize()
addEventListener('resize',resize)
type V=T.Vector3
const v=(x=0,y=0,d=0)=>new T.Vector3(x,y,d)
const gates=[v(0,2,10),v(-6,3.8,18),v(-6,8.1,29),v(0,4.5,40),v(8,1.2,31),v(8,3,12)]
let seed=72189
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296}
const choose=<A,>(items:A[])=>items[Math.floor(rand()*items.length)]!
const clamp=T.MathUtils.clamp
const tau=Math.PI*2, deg=Math.PI/180
function surface(w:number,h:number){
  const c=document.createElement('canvas')
  c.width=w; c.height=h
  return c.getContext('2d')!
}
function texture(c:CanvasRenderingContext2D){
  const t=new T.CanvasTexture(c.canvas)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
  return t
}
// Scuffs, tire arcs, stains, expansion joints and exposed aggregate.
const concrete=surface(1024,1024)
concrete.fillStyle='#979797'
concrete.fillRect(0,0,1024,1024)
for(let k=8;k<=512;k*=2){
  const layer=surface(k,k)
  for(let i=0;i<k*k;i++){
    const b=rand()*255
    layer.fillStyle='rgb('+b+','+b+','+b+')'
    layer.fillRect(i%k,Math.floor(i/k),1,1)
  }
  concrete.globalAlpha=.12
  concrete.drawImage(layer.canvas,0,0,1024,1024)
}
concrete.globalAlpha=1
for(let i=0;i<40;i++){
  const x=rand()*1024,z=rand()*1024,a=rand()*tau,r=rand()*180+60
  for(let j=0;j<15;j++){
    concrete.beginPath()
    concrete.arc(x,z,r+rand()*20,a+rand()*.18,a+.2+rand())
    concrete.strokeStyle='rgba(21,21,21,.046)'
    concrete.lineWidth=1+rand()*5
    concrete.stroke()
  }
}
for(let i=0;i<5400;i++){
  const x=rand()*1024,z=rand()*1024
  concrete.beginPath()
  concrete.moveTo(x,z); concrete.lineTo(x+rand()**6*60,z+rand()*9-4)
  concrete.strokeStyle=rand()<.4?'#ffffff39':'#00000042'
  concrete.stroke()
}
const atlas=surface(2048,2048)
let tiles=0
function tile(draw:(ctx:CanvasRenderingContext2D)=>void){
  const n=tiles++
  atlas.save()
  atlas.translate(n%4*512,Math.floor(n/4)*256)
  atlas.beginPath();atlas.rect(0,0,512,256);atlas.clip()
  draw(atlas)
  atlas.restore()
  return n+1
}
function sign(main:string,detail:string,background='#103350',ink='#eefaff'){
  return tile(c=>{
    c.fillStyle=background;c.fillRect(0,0,512,256)
    c.strokeStyle=ink;c.lineWidth=5;c.strokeRect(12,12,488,232)
    c.textAlign='center';c.fillStyle=ink
    c.font='900 169px Arial';c.fillText(main,256,168,459)
    c.font='bold 42px Arial';c.fillText(detail,256,224,462)
  })
}
const hazard=tile(c=>{
  c.fillStyle='#fbbc26';c.fillRect(0,0,512,256)
  c.fillStyle='#111621'
  for(let x=-128;x<700;x+=128){
    c.beginPath();c.moveTo(x,0);c.lineTo(x+63,0);c.lineTo(x-65,256);c.lineTo(x-128,256);c.fill()
  }
})
const labels=Array.from({length:4},(_,i)=>tile(c=>{
  c.fillStyle='#fff';c.fillRect(0,0,512,256)
  c.fillStyle='#cbad86';c.fillRect(226,0,60,256)
  c.fillStyle='#927459';c.fillRect(255,0,2,256)
  c.fillStyle='#fff';c.fillRect(226,35,60,186)
  c.fillStyle='#ffffef';c.fillRect(22,57,167,106)
  c.fillStyle='#332c29'
  for(let x=33;x<168;x+=3+rand()*6)c.fillRect(x,103,1+rand()*4,43)
  c.font='bold 25px Arial';c.fillText('WH  /  0'+(i+4),32,92)
  c.font='bold 45px Arial';c.fillText(['↑ ↑','◇','FRAGILE','↑ ↑'][i]!,324,218,157)
  c.fillRect(318,227,163,4)
}))
const exit=sign('EXIT','EMERGENCY','#04895d')
const forkliftLogo=sign('27','LIFT   /   2.5 T','#252931','#ffcd49')
const warn=sign('!','LOW CLEARANCE','#fac437','#17212f')
const meshTile=tile(c=>{
  c.clearRect(0,0,512,256)
  c.strokeStyle='#ced8dc';c.lineWidth=3
  for(let x=-256;x<800;x+=28)for(const a of [-1,1]){
    c.beginPath();c.moveTo(x,0);c.lineTo(x+256*a,256);c.stroke()
  }
})

// Occupancy field for soft contact shadows. Each texel covers 20 cm.
const nx=150,ny=50,nz=250,stride=nx*ny
const occupancy=new Uint8Array(nx*ny*nz)
const occlusion=new T.Data3DTexture(occupancy,nx,ny,nz)
occlusion.format=T.RedFormat
occlusion.minFilter=occlusion.magFilter=T.LinearFilter
// Low obstacles cast a tight contact shadow and a softer projected shadow.
// Bake both once into a separate texture to keep the floor shader cheap.
const floorMask=surface(1200,2000),floorInk=surface(1200,2000)
const floorTexture=texture(floorMask)
floorTexture.flipY=false
floorMask.fillStyle='#fff'
floorMask.fillRect(0,0,1200,2000)
floorInk.scale(40,40)
floorInk.translate(15,0)
function footprint(x:number,d:number,w:number,l:number,dx:number,dz:number){
  floorInk.fillStyle='#000'
  floorInk.fillRect(x-w/2,d-l/2,w,l)
  floorInk.fillStyle='rgba(0,0,0,.19)'
  for(let i=1;i<=12;i++)floorInk.fillRect(x-w/2+dx*i/12,d-l/2+dz*i/12,w,l)
}
function bake(){
  for(const [size,opacity] of [[15,.55],[3,.66]] as const){
    floorMask.filter='blur('+size+'px)'
    floorMask.globalAlpha=opacity
    floorMask.drawImage(floorInk.canvas,0,0)
  }
  floorTexture.needsUpdate=true
  const scratch=new Uint8Array(occupancy.length)
  for(let pass=0;pass<2;pass++)for(const step of [1,nx,stride]){
    for(let i=step;i<occupancy.length-step;i++)
      scratch[i]=(occupancy[i-step]!+2*occupancy[i]!+occupancy[i+step]!)>>2
    occupancy.set(scratch)
  }
  occlusion.needsUpdate=true
}
type Solid={lo:V,hi:V,a?:V,axis?:V,r:number}
const bins:Solid[][]=Array.from({length:375},()=>[])
function register(obj:Solid){
  const {lo,hi}=obj
  for(let i=clamp(Math.floor((lo.x+15)/2),0,14);i<=clamp(Math.floor((hi.x+15)/2),0,14);i++)
    for(let j=clamp(Math.floor(lo.z/2),0,24);j<=clamp(Math.floor(hi.z/2),0,24);j++)
      bins[i+j*15]!.push(obj)
  if(obj.a)return
  const begin=clamp(Math.floor((lo.x+15)*5),0,nx),end=clamp(Math.ceil((hi.x+15)*5),0,nx)
  for(let j=Math.max(0,Math.floor(lo.z*5));j<Math.min(nz,hi.z*5);j++)
    for(let k=Math.max(0,Math.floor(lo.y*5));k<Math.min(ny,hi.y*5);k++){
      const offset=j*stride+k*nx
      occupancy.fill(255,offset+begin,offset+end)
    }
}
function solid(x:number,y:number,d:number,w:number,h:number,l:number){
  register({lo:v(x-w/2,y-h/2,d-l/2),hi:v(x+w/2,y+h/2,d+l/2),r:0})
}
const lampPoints=[v(-1.82,3.79,7.42),v(9.62,4,27),v(-7.6,4.8,39),v(3.12,4.45,33.48),v(-13,3.5,20),v(13,3.5,39)]
const material=new T.ShaderMaterial({
  side:T.DoubleSide,
  uniforms:{maps:{value:texture(atlas)},grain:{value:texture(concrete)},field:{value:occlusion},
    lamps:{value:lampPoints},target:{value:v()},shadowInk:{value:floorTexture}},
  vertexShader:`
    attribute vec3 pigment;
    attribute vec2 info;
    varying vec3 P,N,C;
    varying vec2 uv0,F;
    void main(){
      P=position*vec3(1.,1.,-1.);N=normal;C=pigment;uv0=uv;F=info;
      gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
    }`,
  fragmentShader:`
    precision highp sampler3D;
    varying vec3 P,N,C;
    varying vec2 uv0,F;
    uniform sampler2D maps,grain,shadowInk;
    uniform sampler3D field;
    uniform vec3 lamps[6],target;
    vec3 sampleLamp(vec3 to,vec3 n,vec3 eye,vec3 tint,float gloss){
      float d=dot(to,to);
      vec3 l=to*inversesqrt(.001+d);
      float spec=pow(max(0.,dot(normalize(l+eye),n)),gloss);
      return tint*(.14+.93*max(0.,dot(l,n))+.62*spec)/(1.+d*.13);
    }
    void main(){
      vec3 n=normalize(gl_FrontFacing?N:-N);
      vec3 eye=normalize(cameraPosition*vec3(1.,1.,-1.)-P);
      if(dot(n,eye)<0.)n=-n;
      vec3 col=C;
      float id=F.x;
      if(id>.5){
        float t=floor(id+.5)-1.;
        vec4 decal=texture2D(maps,(vec2(mod(t,4.),7.-floor(t/4.))+.011+.978*uv0)/vec2(4.,8.));
        if(decal.a<.32)discard;
        if(id>1.5 && id<5.5 && decal.g>.92 && decal.b<.98)col=vec3(.95,.93,.87);
        else col*=decal.rgb;
      }
      vec3 q=(P+vec3(15.,0.,0.)+n*.31)/vec3(30.,10.,50.);
      float ao=max(.28,1.-1.22*texture(field,q).r);
      ao*=.74+.26*smoothstep(0.,.53,P.y+max(n.y,0.));
      float high=P.y*.1;
      vec3 light=vec3(.32,.415,.57)*(.88+.18*n.y+.16*high);
      vec2 led=vec2(clamp(floor((P.x+3.)/6.)*6.,-12.,12.),clamp(floor(P.z/8.)*8.+4.,4.,44.));
      vec3 to=vec3(led.x,8.92,led.y)-P;
      float cone=exp(-dot(to.xz,to.xz)*.146);
      light+=sampleLamp(to,n,eye,vec3(.84,.98,1.18),21.)*(1.04+5.4*cone)*(1.-smoothstep(8.5,9.4,P.y));
      light+=vec3(.045,.095,.19)*smoothstep(5.,10.,P.y);
      vec3 amber=vec3(0.);
      for(int i=0;i<6;i++){
        vec3 a=lamps[i]-P;
        if(dot(a,a)<53.){
          light+=sampleLamp(a,n,eye,vec3(2.22,.96,.24),20.)*(1.-smoothstep(17.,53.,dot(a,a)));
          if(id<-.5)amber+=vec3(.73,.34,.06)*pow(max(0.,dot(normalize(a),reflect(-eye,n))),21.);
        }
      }
      vec3 diff=P-target;
      float rr=length(vec2(length(diff.xy)-1.,diff.z));
      light+=vec3(.02,.8,1.)/(1.+rr*rr*2.);
      float g=texture2D(grain,(P.xz+vec2(.4,1.)*P.y)*.13).r;
      vec3 shine=vec3(0.);
      if(id<-.5){
        vec2 st=P.xz+vec2(15.,0.);
        vec2 seam=abs(fract(st/5.+.5)-.5);
        float rough=texture2D(grain,P.xz*.43).r;
        col*=.28+.86*g+.39*rough;
        ao*=.18+.82*texture2D(shadowInk,st/vec2(30.,50.)).r;
        col*=.58+.42*smoothstep(.0008,.003,min(seam.x,seam.y));
        vec3 ref=reflect(-eye,n);
        vec2 hit=P.xz+ref.xz*8.9/max(.05,ref.y);
        vec2 u=hit-vec2(clamp(floor((hit.x+3.)/6.)*6.,-12.,12.),clamp(floor(hit.y/8.)*8.+4.,4.,44.));
        shine=(amber+vec3(.19,.29,.43)*exp(-dot(u,u)*.14))*rough;
        float hitT=-diff.z/(abs(ref.z)<.001 ? .001 : ref.z);
        float reflected=abs(length((diff+ref*max(hitT,0.)).xy)-1.);
        shine+=vec3(.01,.58,.71)*rough*exp(-1.85*reflected-.18*length(diff.xz))*step(diff.z*ref.z,0.);
        shine*=ao;
      }else col*=.936+.117*g;
      vec3 color=col*light*ao+shine;
      vec3 above=max(color-.76,vec3(0.));
      color=min(color,vec3(.76))+above/(1.+4.3*above);
      color=mix(color,col,clamp(F.y,0.,1.));
      float dist=length(cameraPosition*vec3(1.,1.,-1.)-P);
      color=mix(color,vec3(.11,.195,.30),1.-exp(-.013*dist));
      gl_FragColor=vec4(color,1.);
    }`
})

// Batch all opaque surfaces by vertex count, sharing a single draw material.
let data:number[]=[], indices:number[]=[]
function flush(){
  if(!indices.length)return
  const geo=new T.BufferGeometry()
  const buffer=new T.InterleavedBuffer(new Float32Array(data),13)
  for(const [name,size,start] of [['position',3,0],['normal',3,3],['pigment',3,6],['uv',2,9],['info',2,11]] as const)
    geo.setAttribute(name,new T.InterleavedBufferAttribute(buffer,size,start))
  geo.setIndex(indices)
  scene.add(new T.Mesh(geo,material))
  data=[];indices=[]
}
function face(a:V,b:V,c:V,e:V,color:number,id=0,glow=0){
  if(data.length>13*65000)flush()
  const n=b.clone().sub(a).cross(e.clone().sub(a)).normalize()
  const start=data.length/13
  const r=(color>>16)/255,g=((color>>8)&255)/255,bl=(color&255)/255
  for(const [i,p] of [a,b,c,e].entries())
    data.push(p.x,p.y,-p.z,n.x,n.y,n.z,r,g,bl,i===1||i===2?1:0,i>=2?1:0,id,glow)
  indices.push(start,start+1,start+2,start,start+2,start+3)
}
const white=0xffffff, steel=0x738698, dark=0x24313f, black=0x151a21, orange=0xff671d, yellow=0xffb819, blue=0x245589
function box(x:number,y:number,z:number,w:number,h:number,l:number,color:number,collide=true,id=0,glow=0){
  const a=x-w/2,b=x+w/2,j=y-h/2,k=y+h/2,s=z-l/2,t=z+l/2
  if(collide)solid(x,y,z,w,h,l)
  const p=v(a,j,s),q=v(b,j,s),r=v(b,k,s),u=v(a,k,s),m=v(a,j,t),n=v(b,j,t),o=v(b,k,t),f=v(a,k,t)
  face(p,q,r,u,color,id,glow);face(n,m,f,o,color,id,glow)
  face(m,p,u,f,color,id,glow);face(q,n,o,r,color,id,glow)
  face(u,r,o,f,color,0,glow);face(m,n,q,p,color,0,glow)
}
function rod(a:V,b:V,r:number,color:number,collide=true,count=6,glow=0){
  const axis=b.clone().sub(a)
  if(collide)register({lo:a.clone().min(b).addScalar(-r),hi:a.clone().max(b).addScalar(r),a,axis:axis.clone(),r})
  const u=axis.clone().cross(Math.abs(axis.y)>.99*axis.length()?v(1):v(0,1)).setLength(r)
  const w=axis.clone().cross(u).setLength(r)
  let p=a.clone().add(u),q=b.clone().add(u)
  for(let i=1;i<=count;i++){
    const t=tau*i/count,off=u.clone().multiplyScalar(Math.cos(t)).addScaledVector(w,Math.sin(t))
    const j=a.clone().add(off),k=b.clone().add(off)
    face(p,j,k,q,color,0,glow)
    if(count>7){face(a,p,j,j,color,0,glow);face(b,k,q,q,color,0,glow)}
    p=j;q=k
  }
}
function board(x:number,y:number,z:number,w:number,h:number,id:number,side=-1,glow=.28){
  box(x,y,z,w+.06,h+.06,.06,dark)
  const a=x+w*side/2,b=x-w*side/2,t=z+side*.032
  face(v(a,y-h/2,t),v(b,y-h/2,t),v(b,y+h/2,t),v(a,y+h/2,t),white,id,glow)
}
const haloMap=surface(128,128)
const gradient=haloMap.createRadialGradient(64,64,0,64,64,64)
for(const [f,a] of [[0,1],[.1,.53],[.3,.19],[.6,.047],[1,0]] as const)
  gradient.addColorStop(f,'rgba(255,255,255,'+a+')')
haloMap.fillStyle=gradient;haloMap.fillRect(0,0,128,128)
const haloTexture=texture(haloMap)
function halo(x:number,y:number,z:number,w:number,h:number,color:number,power:number){
  const sp=new T.Sprite(new T.SpriteMaterial({map:haloTexture,color,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:power}))
  sp.scale.set(w,h,1);sp.position.set(x,y,-z);scene.add(sp)
  return sp
}
// The slab and markings share the same weathering and reflected lights.
function paint(x:number,z:number,w:number,l:number,color:number,y=.006){
  face(v(x-w/2,y,z-l/2),v(x+w/2,y,z-l/2),v(x+w/2,y,z+l/2),v(x-w/2,y,z+l/2),color,-1)
}
paint(0,25,30,50,0x677281,0)
for(const x of [-13.3,-7.75,-4.25,-2.05,2.05,6.24,9.76,13.3]){
  paint(x,25,.105,47,yellow)
  paint(x+.15,25,.03,47,0xe4dba7)
  for(let i=2;i<49;i+=2)paint(x-.16,i,.24,.055,yellow)
}
for(const z of [2,13,20,34,44,48]){
  for(let x=-14;x<15;x+=1.5)paint(x,z,1.01,.09,0xd2dce2,.008)
}
for(const x of [0,8,-6])for(let z=4;z<47;z+=7){
  const dir=x===8?-1:1
  paint(x,z,.13,.89,0xe4e6d5)
  face(v(x-.44,.007,z+dir*.35),v(x+.44,.007,z+dir*.35),v(x,.007,z+dir*.93),v(x,.007,z+dir*.93),0xe4e6d5,-1)
}
for(const s of [-1,1]){
  box(s*15.08,5,25,.16,10,50,0x75808c,false)
  box(s*14.97,1,25,.06,2,50,0x334b64,false)
  box(s*14.93,2.08,25,.07,.14,50,yellow,false)
  for(let z=.25;z<50;z+=.46)box(s*14.96,6,z,.08,7.7,.035,steel,false)
  for(let z=1;z<50;z+=6){
    box(s*14.72,5,z,.42,10,.35,dark)
    box(s*14.67,.65,z,.5,1.3,.44,yellow)
  }
}
for(const s of [1,-1]){
  const d=s===1?0:50
  box(0,5,d-s*.08,30,10,.16,0x6f7d89,false)
  for(let x=-14;x<15;x+=.48)box(x,5,d+s*.03,.055,10,.06,steel,false)
  for(let i=0;i<3;i++){
    const x=i*8-3.5
    box(x,2.45,d+s*.14,6.3,4.9,.21,dark)
    for(let j=0;j<25;j++)box(x,j*.19+.09,d+s*.254,5.85,.178,.05,0x77808a,false)
    for(const dx of [-2.95,2.95]){
      box(x+dx,1,d+s*.4,.19,2,.28,yellow)
      box(x+dx,1.2,d+s*.406,.2,.51,.29,black,false)
    }
    box(x,4.91,d+s*.26,6.26,.26,.25,white,true,hazard)
    board(x,6.26,d+s*.2,3,1.6,sign('0'+(i+(s===1?1:4)),'DOCK   /   BAY'),s)
    box(x,5.21,d+s*.35,2.3,.09,.07,0xffdeb2,false,0,1)
    halo(x,5.2,d+s*.45,4,1.35,0xff9b36,.55)
  }
  box(-11,1.32,d+s*.17,1.65,2.64,.18,0x195b60)
  board(-11,2.97,d+s*.31,1.21,.57,exit,s,1)
  halo(-11,2.95,d+s*.45,2.5,1.5,0x22ff99,.26)
}
box(0,10.1,25,30,.2,50,0x303e52,false)
for(let z=1;z<50;z+=6){
  // Shallow roof trusses stay above the high racing line.
  box(0,9.88,z,30,.2,.16,dark)
  box(0,9.36,z,30,.095,.12,steel)
  for(let i=-15;i<15;i++)rod(v(i,i%2?9.38:9.86,z),v(i+1,i%2?9.86:9.38,z),.042,steel)
}
for(const x of [-9,-3,3,9]){
  box(x,9.952,25,2.45,.075,49,0x2e65ad,false,0,.89)
  for(const dx of [-1.2,0,1.2])box(x+dx,9.87,25,.075,.12,50,dark,false)
  for(let z=.5;z<50;z+=1.5)box(x,9.87,z,2.4,.1,.044,dark,false)
}
for(const x of [-11,10.4]){
  box(x,8.88,25,.88,.68,49,steel)
  for(let z=1;z<50;z+=2)box(x,8.88,z,.94,.75,.065,dark,false)
  for(const dx of [-.88,-1.25])rod(v(x+dx,9,0),v(x+dx,9,50),.106,dx===-.88?0xc23422:steel,true,12)
}
for(let x=-12;x<=12;x+=6)for(let z=4;z<50;z+=8){
  const y=x===-6&&z===28?9.37:8.86
  for(const dx of [-.66,.66])rod(v(x+dx,y,z),v(x+dx,10,z),.016,steel)
  box(x,y+.03,z,2.08,.16,.43,dark)
  for(const dz of [-.12,.12])box(x,y-.059,z+dz,1.96,.042,.15,0xe0faff,false,0,1)
  halo(x,y-.16,z,5.45,2.85,0x98ceff,.81)
}
for(const p of lampPoints){
  rod(p,v(p.x,9.65,p.z),.024,black)
  box(p.x,p.y+.16,p.z,.55,.24,.34,dark)
  box(p.x,p.y,p.z,.48,.11,.28,0xffdb86,true,0,1)
  halo(p.x,p.y-.16,p.z,3.7,2.85,0xff9623,.92)
}
flush()

const timber=0xb88250
function pallet(x:number,y:number,z:number,w=1.16,l=1.12){
  if(y===0)footprint(x,z,w,l,-.41,.26)
  solid(x,y+.082,z,w,.164,l)
  for(const dx of [-.42,0,.42]){
    box(x+dx*w,y+.06,z,w*.115,.12,l,timber,false)
  }
  for(let i=-2;i<=2;i++)box(x,y+.14,z+l*i*.2,w,.04,l*.177,0xdaa671,false)
}
function freight(x:number,y:number,z:number,h:number){
  pallet(x,y,z)
  const layers=h>.84?2:1,cols=rand()<.53?1:2
  for(let j=0;j<layers;j++)for(let i=0;i<cols;i++){
    const a=x+(i-(cols-1)/2)*1.08/cols
    const shade=choose([0xc38955,0xb8763d,0xe3b073,0xa77248,0xe2bf8d,0xd19b64])
    const t=y+.165+(j+.5)*h/layers
    box(a,t,z,1.06/cols,h/layers-.012,1.024,shade,true,choose(labels))
    if(j===layers-1)box(a,t+h/layers/2,z,.088,.008,1.025,0xb98a5c,false)
  }
}
function rack(x:number,start:number,end:number,name:string){
  footprint(x,(start+end)*.5,2.53,end-start,.32,.44)
  const count=Math.round((end-start)/3.06),step=(end-start)/count
  const tag=sign(name,'STORAGE  /  '+name[0])
  for(let i=0;i<=count;i++){
    const d=start+i*step
    for(const s of [-1,1]){
      box(x+s*1.23,3.53,d,.136,7.06,.154,blue)
      box(x+s*1.23,.34,d,.26,.68,.28,yellow)
      for(let j=0;j<4;j++)box(x+s*1.306,.94+1.74*j,d,.022,.16,.126,steel,false)
    }
    for(let j=0;j<4;j++)rod(v(x+(j%2?1.21:-1.21),.18+j*1.71,d),v(x+(j%2?-1.21:1.21),1.89+j*1.71,d),.047,steel)
  }
  for(let i=0;i<count;i++){
    const z=start+step*(i+.5)
    for(let level=0;level<=4;level++){
      const y=.08+1.7*level
      for(const s of [-1,1]){
        box(x+s*1.216,y,z,.135,.148,step-.146,orange)
        box(x+s*1.286,y,z-.68,.01,.102,.35,0xf7ecca,false)
      }
      box(x,y+.03,z,2.4,.078,step,0x4e5c68)
      if(level===4){
        for(const offset of [-.47,-.25,0,.25,.47])
          box(x,y+.073,z+offset*step,2.35,.012,.022,0x233446,false)
        for(const s of [-1,1])box(x+1.066*s,y+.075,z,.034,.014,step,steel,false)
      }
      if(level===4)continue
      if((i+level)%4===2||rand()<.105)continue
      for(const a of [-.58,.58])for(const b of [-.635,.635])
        if(rand()>.125)freight(x+a,y+.071,z+b,choose([.69,1.19,1.28,1.32]))
    }
  }
  for(const s of [-1,1]){
    const z=s<0?start:end
    board(x,name==='A1'&&s===-1?4.79:5.23,z+s*.128,2.27,1.23,tag,s,.51)
    box(x,.32,z+s*.244,2.8,.46,.16,white,true,hazard,.22)
    footprint(x,z+s*.244,2.78,.22,.08,.06)
    for(const dx of [-1.28,1.28]){
      rod(v(x+dx,0,z+s*.27),v(x+dx,.86,z+s*.27),.098,yellow,true,10)
      rod(v(x+dx,.5,z+s*.27),v(x+dx,.68,z+s*.27),.1,black,false,10)
    }
  }
  flush()
}
rack(-4.53,8.6,12,'A1')
rack(4.65,6.35,15.65,'B1')
rack(4.65,17.65,29.6,'B2')
rack(-2.85,21.3,30,'A2')
rack(-9.38,21.3,33.4,'A3')
rack(-10.6,5,14,'A4')
rack(11.84,7,19,'B3')
rack(11.84,22,31,'B4')
for(const x of [-6.65,-5.35,-4.05])freight(x,0,18,.96)
for(const x of [1.46,2.68])for(let j=0;j<4;j++)pallet(x,j*.167,19)
for(let x=-1;x<=2;x+=1.3)for(const z of [30,31.3,32.6])freight(x,0,z,1.18)
function forklift(x:number,d:number,dir:number){
  const z=(offset:number)=>d+dir*offset
  footprint(x,d,1.51,2.34,-.55,-dir*.56)
  footprint(x,z(1.13),1.15,.21,-.48,-dir*.71)
  const gold=0xffac0c
  box(x,.38,d,1.24,.39,2.12,black)
  box(x,.74,z(-.28),1.39,.49,1.73,gold,true,0,.19)
  box(x,1.08,z(-.72),1.32,.27,.75,gold)
  box(x,.77,z(.7),1.18,.29,.55,dark)
  box(x,1.02,z(-1.08),1.23,.24,.17,black)
  for(const s of [-1,1]){
    for(const dz of [-.73,.73]){
      const r=dz>0?.395:.32
      const wheel=(a:number,b:number,radius:number,c:number)=>rod(v(x+s*a,r,z(dz)),v(x+s*b,r,z(dz)),radius,c,false,16)
      wheel(.48,.792,r,black);wheel(.795,.812,r*.64,steel);wheel(.814,.83,r*.43,dark)
      wheel(.831,.846,r*.22,0xe6a21a)
      for(let i=0;i<6;i++){
        const h=r+Math.sin(i*tau/6)*r*.33,t=z(dz)+Math.cos(i*tau/6)*r*.33
        rod(v(x+s*.83,h,t),v(x+s*.848,h,t),.018,0xc5d3d7,false,8)
      }
      // Approximate the cylindrical tire with narrow horizontal chords.
      for(let k=-4;k<=4;k++){
        const h=2*r/9
        solid(x+s*.66,r+k*h,z(dz),.36,h,2*Math.sqrt(r*r-(k*h)**2))
      }
    }
    for(const a of [-.58,.67])rod(v(x+s*.59,.92,z(a)),v(x+s*.56,2.35,z(a-.09)),.056,dark)
    box(x+s*.51,1.37,z(1.13),.102,2.62,.17,0x303844)
    box(x+s*.51,1.37,z(1.222),.031,2.55,.014,steel,false)
    for(const h of [.43,2.41])box(x+s*.51,h,z(1.237),.084,.21,.017,yellow,false,0,.44)
    rod(v(x+s*.256,.42,z(1.089)),v(x+s*.256,1.35,z(1.089)),.055,black)
    rod(v(x+s*.256,1.34,z(1.089)),v(x+s*.256,2.61,z(1.089)),.034,0xb9cdd4)
    box(x+s*.702,.875,z(-.378),.018,.114,1.43,white,false,hazard,.29)
    for(let j=0;j<5;j++)box(x+s*.702,.687,z(-.42+j*.12),.021,.145,.041,dark,false)
    box(x+s*.385,1.41,z(1.18),.082,2.52,.11,steel)
    box(x+s*.377,.49,z(1.33),.125,.88,.126,dark)
    box(x+s*.377,.085,z(1.91),.131,.085,1.27,dark)
    footprint(x+s*.377,z(1.91),.135,1.27,-.094,.045)
    box(x+s*.52,2.21,z(.64),.228,.16,.13,black)
    box(x+s*.52,2.21,z(.714),.19,.12,.036,0xfff3c4,false,0,1)
    halo(x+s*.52,2.21,z(.78),.89,.65,0xffc88c,.53)
    box(x+s*.53,1.11,z(-1.175),.17,.072,.03,0xff3131,false,0,1)
  }
  for(const a of [.37,.86,2.63])box(x,a,z(1.22),1.16,.104,.154,0x313c4a)
  box(x,2.63,z(1.303),.78,.089,.016,white,false,hazard,.5)
  board(x,.628,z(1.3),.46,.245,forkliftLogo,dir,.6)
  for(let i=-2;i<=2;i++)rod(v(x+i*.14,.89,z(1.2)),v(x+i*.14,1.61,z(1.2)),.018,steel)
  box(x,1.64,z(1.2),.92,.068,.09,steel)
  box(x,1.092,d,.63,.147,.59,black)
  box(x,1.38,z(-.307),.62,.65,.12,black)
  rod(v(x,.84,z(.51)),v(x,1.47,z(.38)),.05,dark)
  rod(v(x,1.47,z(.38)),v(x,1.52,z(.38)),.189,black,false,12)
  box(x,2.359,z(-.057),1.43,.113,1.63,gold,true,0,.23)
  for(let j=-2;j<=2;j++)box(x+j*.18,2.424,d,.11,.025,1.22,dark,false)
  rod(v(x-.47,2.4,z(-.59)),v(x-.47,2.65,z(-.59)),.095,0xff8005,true,12,1)
  halo(x-.47,2.64,z(-.59),1.5,1.27,0xff8d11,.79)
  board(x,.69,z(-1.17),.69,.34,forkliftLogo,-dir)
}
forklift(-2.45,7.08,-1)
forklift(3.74,31.76,1)
forklift(-12.44,17.5,-1)
// Elevated transfer line over the return aisle.
for(const s of [-1,1]){
  box(8,3.03,26+s*.664,4.84,.29,.119,white,true,hazard,.38)
  for(const x of [6.02,9.98]){
    box(x,1.49,26+s*.61,.155,2.98,.147,steel)
    box(x,.43,26+s*.61,.226,.86,.208,yellow)
  }
}
for(let x=5.68;x<10.39;x+=.152)rod(v(x,3.11,25.36),v(x,3.11,26.64),.069,steel,false,8)
solid(8,3.11,26,4.8,.138,1.29)
board(8,3.44,26.75,1.48,.65,warn,1,.68)
for(const x of [6.52,9.47])freight(x,3.184,26,.88)
for(const z of [25.43,26.57])box(8,2.95,z,2.6,.082,.121,0xffbe69,false,0,1)
// Rear mezzanine, stairs and glazed operations room.
function fence(a:V,b:V,mesh=false){
  const h=mesh?2.86:1.1,n=Math.ceil(a.distanceTo(b)/1.7)
  for(let i=0;i<=n;i++){
    const p=a.clone().lerp(b,i/n),q=a.clone().lerp(b,(i+1)/n)
    rod(p,p.clone().add(v(0,h)),.042,mesh?steel:yellow)
    if(mesh&&i<n){
      const u=v(0,h)
      face(p,q,q.clone().add(u),p.clone().add(u),steel,meshTile)
      solid((p.x+q.x)/2,p.y+h/2,(p.z+q.z)/2,Math.abs(q.x-p.x)+.035,h,Math.abs(q.z-p.z)+.035)
    }
  }
  for(const dy of [.04,h*.5,h])rod(a.clone().add(v(0,dy)),b.clone().add(v(0,dy)),.046,mesh?dark:yellow)
}
box(-10.54,3.82,43.55,8.84,.36,12.87,steel)
footprint(-10.54,43.55,8.84,12.87,.21,.26)
footprint(-5.23,43.12,1.8,7,.32,.15)
for(const x of [-14.47,-6.45])for(const z of [37.55,43,49.5])box(x,1.84,z,.256,3.68,.26,dark)
fence(v(-14.93,4,37.2),v(-6.18,4,37.2))
fence(v(-6.18,4,37.2),v(-6.18,4,46.59))
box(-5.23,3.82,48.26,1.85,.36,3.43,steel)
fence(v(-4.31,4,46.56),v(-4.31,4,49.9))
for(let i=0;i<20;i++){
  const h=(i+1)*.2
  box(-5.23,h-.09,39.74+i*.35,1.76,.18,.35,steel)
  box(-5.23,h-.02,39.562+i*.35,1.76,.04,.033,yellow,false)
}
for(const x of [-6.08,-4.38]){
  fence(v(x,.16,39.74),v(x,4,46.55))
  rod(v(x,0,39.74),v(x,3.78,46.58),.116,dark)
}
box(-11.43,5.6,45.95,6.78,3.2,7.92,0x60707f)
for(let i=0;i<5;i++){
  box(-14.08+i*1.316,5.74,41.96,1.18,1.38,.082,0xffcb88,false,0,.78)
  box(-8.02,5.74,42.72+i*1.39,.09,1.38,1.26,0xffdba0,false,0,.76)
}
for(let i=0;i<9;i++)box(-11.45,5.16+i*.155,41.904,6.6,.034,.044,dark,false)
board(-11.35,3.74,37.04,3.5,1.12,sign('OPS','CONTROL   ROOM'))
fence(v(9.69,0,34),v(9.69,0,42),true)
fence(v(9.69,0,34),v(14.87,0,34),true)
fence(v(9.69,0,42),v(12.97,0,42),true)
for(const x of [11,12.25])for(const d of [35,36.2,40])freight(x,0,d,1.18)
for(const x of [-14.3,14.3])for(const z of [5,16,31,44]){
  box(x,3.15,z,.33,.42,.4,black)
  box(x,3.42,z,.28,.24,.29,0xff2514,true,0,1)
  halo(x,3.49,z,2.63,2.2,0xff2307,.64)
}
flush()
bake()


// A dim housing, illuminated core and depth-tested halo in a single surface.
const rings=gates.map((p,index)=>{
  const m=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{status:{value:0},clock:{value:0}},
    vertexShader:`
      varying vec2 q;
      void main(){
        q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 q;
      uniform float status,clock;
      void main(){
        float r=length(q),a=atan(q.y,q.x);
        float d=abs(r-1.041);
        float activeRing=step(.5,status);
        float on=step(-.5,status);
        float tick=step(.78,cos(a*8.));
        float frame=1.-smoothstep(.047,.054,abs(r-1.052));
        float core=(1.-smoothstep(.023,.034,d))*step(-.965,cos(8.*a));
        float bar=(1.-smoothstep(.021,.027,abs(r-1.146)))*tick;
        float shine=exp(-8.8*d)*(.92+.08*sin(clock*3.));
        float alpha=max(frame,bar)*(.45+activeRing*.55)+on*shine*(.1+.58*activeRing);
        if(alpha<.004)discard;
        vec3 c=mix(vec3(.075,.135,.195),vec3(.06,.91,1.),on*min(1.,core+bar+shine*.6+activeRing*.48));
        c+=vec3(.79,.13,.07)*activeRing*(1.-smoothstep(.0,.022,d))*core;
        gl_FragColor=vec4(c,clamp(alpha,0.,1.));
      }`
  })
  const ring=new T.Mesh(new T.PlaneGeometry(3.18,3.18),m)
  ring.position.set(p.x,p.y,-p.z);ring.renderOrder=10-index
  scene.add(ring)
  return m
})

const normal=v(),delta=v(),point=v()
const limits=[v(1),v(-1),v(0,1),v(0,-1),v(0,0,1),v(0,0,-1)]
// Return the deepest penetration and retain its outward normal.
function penetration(p:V,r:number){
  let depth=0
  const bounds=[15+p.x,15-p.x,p.y,10-p.y,p.z,50-p.z]
  for(let i=0;i<6;i++)if(r-bounds[i]!>depth){
    depth=r-bounds[i]!;normal.copy(limits[i]!)
  }
  for(let i=Math.max(0,Math.floor((p.x+15-r)/2));i<=Math.min(14,Math.floor((p.x+15+r)/2));i++)
    for(let j=Math.max(0,Math.floor((p.z-r)/2));j<=Math.min(24,Math.floor((p.z+r)/2));j++)
      for(const o of bins[i+15*j]!){
        const {lo,hi,a,axis}=o
        if(p.x<lo.x-r||p.x>hi.x+r||p.y<lo.y-r||p.y>hi.y+r||p.z<lo.z-r||p.z>hi.z+r)continue
        if(a&&axis)point.copy(a).addScaledVector(axis,clamp(delta.subVectors(p,a).dot(axis)/axis.lengthSq(),0,1))
        else point.copy(p).clamp(lo,hi)
        const dist=delta.subVectors(p,point).length()
        if(r+o.r-dist<=depth)continue
        if(dist>1e-8){
          depth=r+o.r-dist;normal.copy(delta).divideScalar(dist)
        }else{
          const edge=[hi.x-p.x,p.x-lo.x,hi.y-p.y,p.y-lo.y,hi.z-p.z,p.z-lo.z]
          const min=Math.min(...edge)
          depth=r+min;normal.copy(limits[edge.indexOf(min)]!)
        }
      }
  return depth
}
const start=v(0,2,3)
function validate(){
  let last=start,ok=true
  for(const next of gates){
    const length=last.distanceTo(next)
    for(let i=0;i<=Math.ceil(length*10);i++){
      const p=v().lerpVectors(last,next,Math.min(1,i*.1/length))
      if(penetration(p,.9)>1e-6){
        ok=false;console.warn('Route obstructed',p.x,p.y,p.z);break
      }
    }
    last=next
  }
  if(ok)console.log('Route clear')
}
validate()
const pos=start.clone(),vel=v(),desired=v(),previous=v()
let yaw=0,pitch=0,passed=0,collisions=0,seconds=0,view=1,elapsed=0,contactDelay=0
let racing=false,locked=false
const keys=new Set<string>()
const step=1/180
let accumulator=0,stamp=performance.now()
function reset(mode:number){
  view=mode
  keys.clear();vel.setScalar(0)
  passed=collisions=seconds=contactDelay=accumulator=0
  racing=false
  pos.copy(mode===1?start:mode===2?v(-8,8.1,6):v(8,3,46))
  yaw=(mode===1?0:mode===2?18:200)*deg
  pitch=(mode===1?0:mode===2?-17:-5)*deg
  stamp=performance.now()
}
canvas.addEventListener('click',()=>{
  if(!locked)canvas.requestPointerLock()
})
document.addEventListener('pointerlockchange',()=>{
  locked=document.pointerLockElement===canvas
  keys.clear();stamp=performance.now();accumulator=0
})
addEventListener('blur',()=>{keys.clear();if(locked)document.exitPointerLock()})
addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey)return
  if(e.ctrlKey){
    if(!locked||!['ControlLeft','ControlRight','KeyW','KeyA','KeyS','KeyD','KeyE','Space'].includes(e.code))return
    e.preventDefault()
  }
  if(e.repeat)return
  if(e.code==='KeyR'||e.code==='Digit1')reset(1)
  else if(e.code==='Digit2')reset(2)
  else if(e.code==='Digit3')reset(3)
  else if(locked){
    keys.add(e.code)
    if(e.code==='Space')e.preventDefault()
  }
})
addEventListener('keyup',e=>keys.delete(e.code))
addEventListener('mousemove',e=>{
  if(!locked)return
  yaw+=e.movementX*.12*deg
  pitch=clamp(pitch-e.movementY*.12*deg,-89*deg,89*deg)
})
const key=(code:string)=>Number(keys.has(code))
function simulate(){
  const f=key('KeyW')-key('KeyS'),r=key('KeyD')-key('KeyA')
  const u=key('Space')-Math.max(key('ControlLeft'),key('ControlRight'))
  const c=Math.cos(yaw),s=Math.sin(yaw)
  desired.set(c*r+s*f,u,c*f-s*r)
  const moving=desired.lengthSq()>0
  if(moving&&view===1)racing=true
  if(moving)desired.setLength(key('KeyE')?10:6)
  vel.lerp(desired,1-Math.exp(-(moving?5.6:6.9)*step))
  if(vel.lengthSq()<.000001)vel.setScalar(0)
  previous.copy(pos)
  pos.addScaledVector(vel,step)
  contactDelay-=step
  for(let i=0;i<6;i++){
    const push=penetration(pos,.2)
    if(push<=0)break
    pos.addScaledVector(normal,push+.0001)
    const rate=vel.dot(normal)
    if(rate<0)vel.addScaledVector(normal,-rate*1.21)
    if(contactDelay<=0)collisions++
    contactDelay=.15
  }
  if(!racing||passed>=6)return
  const gate=gates[passed]!
  const t=(gate.z-previous.z)/(pos.z-previous.z)
  if(t>0&&t<=1&&point.lerpVectors(previous,pos,t).distanceToSquared(gate)<=1){
    passed++
    if(passed===6){seconds+=step*t;return}
  }
  seconds+=step
}
function frame(){
  const now=performance.now()
  const dt=Math.min(.25,(now-stamp)/1000)
  stamp=now;elapsed+=dt
  if(locked){
    accumulator+=dt
    while(accumulator>=step){simulate();accumulator-=step}
  }
  camera.position.set(pos.x,pos.y,-pos.z)
  camera.rotation.set(pitch,-yaw,0,'YXZ')
  const gate=gates[passed]
  material.uniforms.target!.value.copy(gate??v(0,-100))
  rings.forEach((ring,i)=>{
    ring.uniforms.status!.value=i<passed?-1:i===passed?1:0
    ring.uniforms.clock!.value=elapsed
  })
  let relativeYaw=0,relativePitch=0
  if(gate){
    const diff=delta.subVectors(gate,pos)
    const angle=Math.atan2(diff.x,diff.z)-yaw
    relativeYaw=Math.atan2(Math.sin(angle),Math.cos(angle))/deg
    relativePitch=(Math.atan2(diff.y,Math.hypot(diff.x,diff.z))-pitch)/deg
  }
  ;(window as any).warehouseHUD?.(pos.x,pos.y,pos.z,vel.length(),passed,seconds,view,+locked,relativeYaw,relativePitch,collisions)
  renderer.render(scene,camera)
  requestAnimationFrame(frame)
}
frame()
console.log('Warehouse ready')

