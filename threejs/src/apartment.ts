import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// All layout dimensions are (x, depth, elevation) in metres.
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(65,1,.015,120)
const renderer = new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
document.body.style.cssText='margin:0;overflow:hidden;background:#111'
document.body.appendChild(renderer.domElement)
renderer.shadowMap.enabled=true
renderer.shadowMap.type=THREE.PCFShadowMap
renderer.toneMapping=THREE.ACESFilmicToneMapping
renderer.toneMappingExposure=1.18
scene.background=new THREE.Color(0x192a4b)
let seed=4732
function rnd(){seed=(seed*16807)%2147483647; return seed/2147483647}
const pi=Math.PI, sin=Math.sin, cos=Math.cos
type Mat=THREE.Material|string
const paints=new Map<string,THREE.Material>()
function surface(color:string,roughness=.74,metalness=0,map?:THREE.Texture){
 return new THREE.MeshStandardMaterial({color,roughness,metalness,map:map??null})
}
function material(m:Mat){
 if(typeof m!=='string')return m
 if(!paints.has(m))paints.set(m,surface(m))
 return paints.get(m)!
}
function luminous(color:string,strength=1,map?:THREE.Texture){
 return new THREE.MeshBasicMaterial({color:new THREE.Color(color).multiplyScalar(strength),map:map??null})
}
function texture(w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void){
 const canvas=document.createElement('canvas')
 canvas.width=w; canvas.height=h;draw(canvas.getContext('2d')!)
 const t=new THREE.CanvasTexture(canvas)
 t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=Math.min(16,renderer.capabilities.getMaxAnisotropy())
 t.wrapS=t.wrapT=THREE.RepeatWrapping
 return t
}
function grain(planks:boolean){
 return texture(1024,2048,c=>{
 const n=planks?16:4, w=1024/n
 for(let i=0;i<n;i++){
  for(let z=-Math.round(rnd()*620);z<2048;z+=720){
   const v=planks?190+rnd()*30:201+rnd()*5
   c.fillStyle='rgb('+v+','+(v-30)+','+(v-65)+')'
   c.fillRect(i*w,z,w,720)
   for(let j=0;j<470;j++){
    c.strokeStyle=rnd()<.5?'#64331016':'#fff1d721'
    const u=rnd(), a=rnd()*720,b=Math.min(720,a+30+rnd()*400)
    c.beginPath();c.lineWidth=.4+rnd()*1.35
    for(let k=a;k<b;k+=5)c.lineTo(i*w+u*w+sin(u*pi)*(sin(.022*k+u*5)*2+sin(k*.04)*.8),z+k)
    c.stroke()
   }
   if(planks){c.lineWidth=1.7;c.strokeStyle='#51342390';c.strokeRect(i*w,z,w,720);c.strokeStyle='#ffdeae80';c.lineWidth=.8;c.strokeRect(i*w+1,z+1,w-2,718)}
  }
 }
 })
}
const grainTex=grain(false), oak=surface('#e8c199',.57,0,grainTex), walnut=surface('#926648',.54,0,grainTex),ash=surface('#fff5ea',.58,0,grainTex)
const weave=texture(256,256,c=>{
 for(let y=0;y<256;y++)for(let x=0;x<256;x++){
 const v=165+Math.floor(62*rnd()+25*((x+y)%2))
 c.fillStyle='rgb('+[v,v,v]+')';c.fillRect(x,y,1,1)
 }
})
weave.repeat.set(4,4)
function cloth(color:string){
 const m=surface(color,1,0,weave);m.bumpMap=weave;m.bumpScale=.0015
 return m
}
const linen=cloth('#fff4df'),jade=cloth('#568584'),rust=cloth('#d57f4f'),ink='#27272a',steel=surface('#bfc4c5',.31,.48),brass=surface('#deb06b',.36,.4),ceramic=surface('#fffaf2',.26),paper='#f4eada', plaster=surface('#e1d9ce',.95),trim='#ece2d4'
plaster.bumpMap=weave
plaster.bumpScale=.00025
const solid:number[][]=[]
function block(x:number,d:number,w:number,l:number){solid.push([x-w/2-.22,x+w/2+.22,d-l/2-.22,d+l/2+.22])}
const parts:THREE.Mesh[]=[]
function mesh(g:THREE.BufferGeometry,m:Mat,x:number,d:number,y:number,cast=true){
 const obj=new THREE.Mesh(g,material(m))
 obj.position.set(x,y,-d);obj.castShadow=cast&&!(obj.material instanceof THREE.MeshBasicMaterial)
 obj.receiveShadow=true;parts.push(obj);return obj
}
function box(x:number,d:number,y:number,w:number,l:number,h:number,m:Mat,r=0,collision=false){
 if(collision)block(x,d,w,l)
 return mesh(r?new RoundedBoxGeometry(w,h,l,2,Math.min(r,w/2,l/2,h/2)):new THREE.BoxGeometry(w,h,l),m,x,d,y)
}
function ball(x:number,d:number,y:number,w:number,l:number,h:number,m:Mat){
 const g=new THREE.SphereGeometry(1,20,14);g.scale(w/2,h/2,l/2)
 return mesh(g,m,x,d,y)
}
function cyl(x:number,d:number,y:number,r:number,h:number,m:Mat,b=r,n=28){
 return mesh(new THREE.CylinderGeometry(r,b,h,n),m,x,d,y)
}
function rod(x:number,d:number,y:number,X:number,D:number,Y:number,r:number,m:Mat){
 const v=new THREE.Vector3(X-x,Y-y,d-D)
 const a=cyl((x+X)/2,(d+D)/2,(y+Y)/2,r,v.length(),m,r,12)
 a.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());return a
}
function hoop(x:number,d:number,y:number,r:number,t:number,m:Mat){
 return mesh(new THREE.TorusGeometry(r,t,8,40),m,x,d,y)
}
const shadeTexture=texture(128,128,c=>{
 const a=c.createRadialGradient(64,64,0,64,64,64)
 a.addColorStop(0,'#150c06ff');a.addColorStop(.45,'#150c0699');a.addColorStop(1,'#150c0600')
 c.fillStyle=a;c.fillRect(0,0,128,128)
})
function shade(x:number,d:number,y:number,w:number,l:number,a=.68,wall=0){
 const m=new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:a,map:shadeTexture,side:THREE.DoubleSide})
 const p=mesh(new THREE.PlaneGeometry(w,l),m,x,d,y,false)
 if(wall===0)p.rotation.x=-pi/2
 if(wall===1)p.rotation.y=pi/2
}
function light(x:number,d:number,y:number,color:string,power:number,range:number,shadow=false){
 const p=new THREE.PointLight(color,power,range,2)
 p.position.set(x,y,-d);scene.add(p)
 if(shadow){
 p.castShadow=true;p.shadow.mapSize.set(1024,1024);p.shadow.bias=-.00024;p.shadow.normalBias=.012;p.shadow.camera.near=.04;p.shadow.radius=3
 }
 return p
}
scene.add(new THREE.HemisphereLight(0xffeee0,0xe9c4aa,.53))
const glow=luminous('#ffe4b7',4), warm=luminous('#ffc47d',2)
function fixture(x:number,d:number,r:number,power:number,shadow:boolean){
 cyl(x,d,2.375,r,.05,trim)
 cyl(x,d,2.329,r*.95,.053,glow,r*.89).castShadow=false
 light(x,d,2.18,'#ffdfb3',power,6,shadow)
}
fixture(.03,5.57,.31,5.5,true)
fixture(.1,2.03,.134,3.25,true)
fixture(-1,2.22,.11,1.8,false)
fixture(-1,.68,.105,1.45,false)
light(.06,7.6,1.68,'#709bff',1.4,3.8)
const boards=grain(true);boards.repeat.set(1,1.18)
box(0,4.3,-.05,3.3,6.96,.1,surface('#f1d7b9',.56,0,boards))
box(0,.41,-.126,3.3,.82,.08,'#706966')
for(let i=0;i<9;i++)box(-1.6+i*.4,.41,-.085,.006,.82,.002,'#434044')
box(0,.41,-.085,3.3,.005,.003,'#434044')
box(0,.81,-.04,3.3,.05,.089,oak,.005)
box(0,3.89,2.46,3.45,7.98,.12,plaster)
for(const s of [-1,1]){
 box(s*1.7,3.89,1.2,.1,7.79,2.4,plaster,0,true)
 box(s*1.64,3.89,.032,.02,7.78,.064,oak)
 box(s*1.639,3.89,2.38,.024,7.78,.04,trim)
 for(let d=1;d<8;d+=1.35)shade(s*1.63,d,.003,.39,2.84,.44)
}
box(0,-.05,1.2,3.3,.1,2.6,plaster,0,true)
for(const s of [-1,1]){
 box(s*1.08,3.61,1.2,1.14,.102,2.4,plaster,0,true)
 box(s*.508,3.61,1.035,.062,.15,2.07,oak,.003)
}
box(0,3.61,2.23,1.03,.1,.34,plaster)
box(0,3.61,2.052,1.045,.15,.05,oak)
box(0,3.61,.005,1.04,.16,.01,oak)
// Open sliding panel with reeded glass
box(.98,3.69,1.01,1,.044,2.02,ash)
for(let i=0;i<5;i++){
 box(.969,3.72,1.298+.138*i,.53,.014,.116,'#aba49b',.006)
 for(let j=0;j<30;j++)box(.717+j*.0174,3.729,1.298+.138*i,.007,.003,.111,'#c9bfb1')
}
box(.982,3.706,2.046,1.084,.083,.056,oak,.005)
box(.57,3.72,1,.042,.015,.15,ink,.006)
box(.57,3.729,1,.024,.006,.13,brass)
function switches(x:number,d:number,y:number,side=false){
 box(x,d,y,side?.02:.078,side?.078:.02,.132,trim,.006)
 for(let i=0;i<2;i++)box(x+(side?.01:0),d+(side?0:.01),y-.029+i*.058,side?.012:.062,side?.062:.012,.046,ceramic,.004)
}
switches(-1.625,4.027,1.22,true)
switches(-.489,1.36,1.18,true)
// Recessed closet
box(-1.07,3.01,1.2,1.16,.09,2.4,plaster)
box(-.54,3.29,1.2,.09,.55,2.4,plaster,0,true)
for(let i=0;i<4;i++){
 const x=-1.498+i*.278
 box(x,3.681,1.054,.273,.044,2.108,ash,.004)
 if(i===1||i===2){
 const u=x+(i===1?.083:-.083)
 rod(u,3.742,.89,u,3.742,1.09,.009,steel)
 for(const y of [.9,1.08])rod(u,3.7,y,u,3.742,y,.008,steel)
 }
}
box(-1.08,3.683,2.14,1.14,.05,.066,oak)
// Entry door and shoe storage
box(.03,.016,1,.91,.043,2.16,'#443f3d',0,true)
box(.03,.041,.99,.85,.02,2.1,'#726e69')
box(.2,.077,1.994,.31,.066,.073,steel,.01)
rod(.2,.081,2.03,-.02,.105,2.08,.012,steel)
rod(0,.05,1.46,0,.07,1.46,.017,brass)
box(-.303,.072,1,.066,.036,.244,steel,.01)
rod(-.303,.09,1,-.303,.145,1,.017,steel)
rod(-.303,.145,1,-.176,.145,1,.015,steel)
box(.04,.115,.405,.32,.14,.32,trim,.025)
box(.04,.193,.42,.22,.012,.028,ink)
box(1.165,.375,.44,.945,.706,1.01,trim,.01,true)
box(1.165,.375,.962,.962,.72,.035,oak,.006)
for(let i=0;i<2;i++){
 box(.682,.2+i*.35,.463,.02,.341,.913,ash,.006)
 rod(.65,.327+i*.093,.61,.65,.327+i*.093,.736,.01,steel)
 const x=.344+i*.144
 ball(x,.53,-.061,.132,.279,.046,paper)
 ball(x,.524,-.022,.126,.257,.085,'#434147')
 ball(x,.594,.013,.099,.119,.05,ink)
 for(let j=0;j<4;j++)rod(x-.043,.46+j*.019,.016,x+.043,.46+j*.019,.016,.004,paper)
}
function plant(x:number,d:number,y:number,s:number){
 shade(x,d,y+.003,s*.64,s*.61)
 cyl(x,d,y+.125*s,s*.15,s*.25,ceramic,s*.112)
 cyl(x,d,y+.252*s,.141*s,.007,surfaceSoil)
 for(let i=0;i<13;i++){
 const a=i*2.4,dist=s*(.09+.27*rnd()),h=s*(.36+.43*rnd())
 const X=x+cos(a)*dist,D=d+sin(a)*dist
 rod(x,d,y+.245*s,X,D,y+h,s*.005,'#425134')
 const leaf=ball(X,D,y+h,.138*s,.04*s,.291*s,['#476139','#677d49','#395c46'][i%3])
 leaf.rotation.order='YXZ';leaf.rotation.y=a+pi/2;leaf.rotation.x=-1.1
 }
}
const surfaceSoil='#34231d'
plant(.96,.44,.982,.43)
// Bath and WC
box(-1.07,.69,-.036,1.16,1.38,.08,'#c1b4a2')
box(-1.07,1.38,1.2,1.16,.078,2.4,plaster,0,true)
for(const [a,b] of [[0,.435],[1.148,1.76],[2.52,3]]){
 box(-.54,(a+b)/2,1.2,.09,b-a,2.4,plaster,0,true)
}
for(const [d,l] of [[.79,.716],[2.14,.76]]){
 for(const s of [-1,1])box(-.54,d+s*l/2,1,.115,.038,2,ash)
 box(-.54,d,2.2,.09,l,.4,trim)
 box(-.54,d,2,.115,l,.05,oak)
 box(-.54,d,.006,.113,l,.018,steel)
}
shade(-1.28,.7,.009,1.22,.71)
block(-1.31,.7,.645,.416)
box(-1.515,.7,.5,.227,.43,.61,ceramic,.049)
ball(-1.515,.7,.81,.184,.369,.047,'#b6b0a4')
rod(-1.56,.7,.81,-1.56,.7,.935,.012,steel)
rod(-1.56,.7,.935,-1.485,.7,.91,.012,steel)
ball(-1.223,.7,.246,.56,.391,.309,ceramic)
cyl(-1.26,.7,.122,.144,.245,ceramic,.155).scale.x=1.19
ball(-1.181,.7,.402,.514,.393,.059,trim)
ball(-1.181,.7,.424,.493,.382,.043,ceramic)
box(-1.29,.94,.391,.24,.085,.051,trim,.012)
for(let i=0;i<4;i++)box(-1.22-i*.041,.94,.419,.031,.052,.009,i===0?'#df9879':steel,.003)
rod(-.981,1.27,.75,-.851,1.27,.75,.059,paper)
box(-.916,1.279,.815,.15,.12,.012,steel)
box(-1.512,.686,1.66,.269,1.298,.034,oak)
for(let i=0;i<3;i++)cyl(-1.5,.31+i*.142,1.739,.06,.122,paper)
box(-1.078,2.19,.01,1.142,1.54,.023,'#d7d4cd')
for(let i=0;i<11;i++)box(-1.078,1.45+i*.146,.022,1.142,.003,.002,'#bfbcb4')
for(let i=0;i<8;i++)box(-1.62+i*.151,2.19,.022,.003,1.54,.002,'#bfbcb4')
box(-1.317,2.188,.084,.653,1.491,.132,ceramic,.022,true)
cyl(-1.319,2.742,.152,.031,.006,steel)
shade(-1.319,2.192,.154,.767,1.853,.37)
for(const s of [-1,1]){
 box(-1.317+s*.287,2.193,.295,.078,1.477,.455,ceramic,.02)
 box(-1.317,2.193+s*.692,.295,.582,.09,.455,ceramic,.02)
 box(-1.317+s*.294,2.193,.526,.066,1.454,.064,ceramic,.027)
 box(-1.317,2.193+s*.7,.526,.612,.071,.064,ceramic,.026)
}
box(-.817,2.937,1.391,.424,.021,.783,steel)
box(-.817,2.921,1.391,.397,.013,.759,'#99acb3')
box(-.828,2.87,.93,.467,.175,.036,trim)
rod(-1.15,2.86,.741,-.787,2.86,.741,.035,steel)
rod(-1.09,2.86,.74,-1.09,2.672,.715,.017,steel)
const hose=new THREE.CatmullRomCurve3([[-.8,.727,-2.855],[-.714,.46,-2.67],[-.618,.742,-2.65],[-.61,1.69,-2.868]].map(v=>new THREE.Vector3(...v)))
mesh(new THREE.TubeGeometry(hose,40,.011,8,false),steel,0,0,0)
rod(-.61,2.868,1.69,-.61,2.8,1.889,.02,steel)
rod(-.61,2.8,1.889,-.61,2.758,1.876,.064,steel)
function bottles(x:number,d:number,y:number){
 for(let i=0;i<3;i++){
 const X=x+i*.089
 cyl(X,d,y+.097,.037,.194,[ceramic,'#87715b','#97a69c'][i])
 cyl(X,d,y+.216,.015,.048,ink)
 box(X+.019,d,y+.245,.059,.018,.011,ink)
 box(X,d-.038,y+.091,.05,.005,.065,paper)
 }
}
bottles(-.939,2.863,.95)
// Compact utility line
box(1.26,1.112,.052,.71,.724,.104,trim,.012,true)
box(1.232,1.102,.49,.619,.572,.816,ceramic,.043)
box(1.232,1.102,.904,.61,.57,.034,'#888b90',.016)
box(1.275,1.102,.921,.447,.51,.03,'#393f4a',.015)
box(1.09,1.102,.94,.041,.31,.01,steel,.005)
for(let i=0;i<7;i++)box(.973,.926+i*.058,.926,.052,.038,.013,i===6?'#c76d5c':trim,.006)
rod(1.62,1.27,1.32,1.484,1.27,1.32,.026,steel)
rod(1.484,1.27,1.32,1.472,1.27,.936,.017,trim)
box(1.465,1.103,1.532,.361,.654,.035,ash)
bottles(1.35,.95,1.55)
for(let i=0;i<3;i++)box(1.459,1.27,1.592+i*.078,.263,.243,.079,i===1?jade:linen,.031)
box(1.31,1.78,.729,.641,.577,1.417,'#b9b7b2',.02,true)
for(const [y,h] of [[.264,.49],[.981,.897]]){
 box(.953,1.781,y,.081,.58,h,ceramic,.024)
 box(.91,1.784,y-h/2+.035,.012,.47,.038,'#8a8581',.005)
}
const note=texture(256,320,c=>{
 c.fillStyle='#fff5d6';c.fillRect(0,0,256,320)
 c.fillStyle='#7d5349';c.font='bold 29px sans-serif';c.fillText('GROCERY',36,88)
 c.font='25px cursive'
 for(const [i,t] of ['Coffee','Milk','Bread','Soap'].entries()){
 c.strokeStyle='#c4aaa0';c.strokeRect(32,112+i*46,20,20)
 c.fillText(t,72,132+i*46)
 }
})
sidePanel(.905,1.63,1.163,.153,.197,surface('#fff',.82,0,note),-1)
rod(.895,1.638,1.236,.91,1.638,1.236,.021,'#d98549')
box(1.242,1.781,1.59,.394,.509,.291,trim,.018)
box(1.033,1.744,1.59,.031,.391,.236,ink,.007)
for(const y of [1.534,1.648])rod(1.009,1.979,y,1.043,1.979,y,.032,steel)
box(1.321,2.826,.33,.633,1.46,.602,ash,.005,true)
box(1.297,2.162,.863,.684,.147,.057,steel,.005)
box(1.297,3.15,.863,.684,.831,.057,steel,.005)
box(1.001,2.485,.863,.092,.503,.057,steel,.005)
box(1.536,2.485,.863,.206,.503,.057,steel,.005)
for(let i=0;i<4;i++){
 const d=2.282+i*.364
 box(.998,d,.444,.029,.353,.756,ash,.004)
 rod(.953,d-.09,.738,.953,d+.09,.738,.009,steel)
 for(const j of [-1,1])rod(.953,d+.09*j,.738,.99,d+.09*j,.738,.007,steel)
}
for(let i=0;i<6;i++)for(let j=0;j<10;j++)box(1.634,2.164+j*.147,.966+i*.151,.023,.144,.148,ceramic,.004)
box(1.433,2.82,2.109,.413,1.465,.578,trim,.005)
for(let i=0;i<4;i++)box(1.223,2.28+i*.364,2.114,.028,.358,.561,ash,.006)
box(1.358,2.475,1.801,.1,.471,.022,glow)
light(1.24,2.51,1.563,'#fff2d9',.53,1.7)
for(const i of [-1,1]){
 box(1.24+i*.199,2.485,.8,.016,.533,.176,steel,.007)
 box(1.24,2.485+i*.255,.8,.401,.016,.176,steel,.007)
}
box(1.24,2.485,.713,.428,.539,.016,steel,.007)
cyl(1.285,2.496,.724,.052,.009,'#57585a')
cyl(1.285,2.496,.73,.036,.006,steel)
shade(1.24,2.485,.723,.55,.61,.35)
cyl(1.535,2.536,1.044,.022,.297,steel)
rod(1.535,2.536,1.18,1.326,2.536,1.18,.017,steel)
cyl(1.326,2.536,1.151,.022,.061,steel)
box(.944,2.646,.601,.021,.154,.308,jade,.009)
for(const y of [.471,.482,.502])box(.932,2.646,y,.004,.153,.005,linen)
box(.742,3.54,1.385,.195,.056,.246,trim,.011)
box(.742,3.506,1.424,.159,.019,.111,ink,.004)
box(.742,3.495,1.424,.138,.008,.089,'#38424a')
for(let i=0;i<3;i++)box(.689+i*.052,3.506,1.324,.04,.015,.021,i===2?'#93aea1':ceramic,.006)
shade(1.001,2.837,.004,.647,2.221,.81)
shade(.976,1.806,.004,.454,.941,.72)
for(const x of [-1.325,-.76,.748,1.256])shade(x,3.713,.004,1.477,.474,.68)
box(1.306,3.203,.903,.532,.537,.021,ink,.009)
cyl(1.3,3.206,.915,.178,.007,'#444347')
cyl(1.3,3.206,.963,.137,.094,'#865749',.117)
cyl(1.3,3.206,1.013,.141,.009,steel)
cyl(1.3,3.206,1.032,.031,.03,ink)
rod(1.198,3.182,.983,.984,3.088,1.043,.021,ink)
// Soft furnishings
function rugPattern(){
 return texture(768,1536,c=>{
 c.fillStyle='#d2b492';c.fillRect(0,0,768,1536)
 for(let i=0;i<5;i++){
  c.strokeStyle=['#985b41','#3c544e','#e1c8ac','#3c544e','#985b41'][i]
  c.lineWidth=[7,11,3,5,2][i];c.strokeRect(15+10*i,15+10*i,738-20*i,1506-20*i)
 }
 c.translate(384,768)
 for(let i=-2;i<=2;i++)for(let j=-5;j<=5;j++){
 c.save();c.translate(i*121,j*121);c.rotate(pi/4)
 c.fillStyle=(i+j)%2?'#a76549':'#48605c'
 c.fillRect(-28,-28,56,56);c.clearRect(-14,-14,28,28);c.fillStyle='#dfc8ab';c.fillRect(-15,-15,30,30)
 c.restore()
 }
 for(let j=-5;j<=4;j++)for(let i=-2;i<=1;i++){
 c.fillStyle='#a58662';c.fillRect(i*121+53,j*121+53,13,13)
 }
 for(let i=-768;i<768;i+=3){c.fillStyle='rgba(52,32,15,'+rnd()*.22+')';c.fillRect(-384,i,768,1.5)}
 for(let i=0;i<85000;i++){c.fillStyle=rnd()<.5?'#59351e36':'#ffffee48';c.fillRect(rnd()*768-384,rnd()*1536-768,2,3)}
 })
}
box(.097,5.783,.008,1.359,2.484,.016,surface('#faf7ed',1,0,rugPattern()),.006)
for(let i=0;i<85;i++)for(const d of [4.52,7.044])box(-.568+i*.0159,d,.006,.009,.035+rnd()*.03,.006,linen)
function legs(x:number,d:number,y:number,w:number,l:number,m:Mat,t=.04){
 for(const i of [-1,1])for(const j of [-1,1]){
 box(x+i*w/2,d+j*l/2,y/2,t,t,y,m,.004)
 shade(x+i*w/2,d+j*l/2,.002,.19,.19)
 }
}
function soften(obj:THREE.Mesh,f:(x:number,d:number,y:number)=>number[]){
 const g=obj.geometry,p=g.attributes.position
 for(let i=0;i<p.count;i++){
 const [x,d,y]=f(p.getX(i),-p.getZ(i),p.getY(i))
 p.setXYZ(i,x,y,-d)
 }
 g.computeVertexNormals()
}
const bx=-1.107
shade(bx,6.37,.003,1.72,3.28,.92)
legs(bx,6.36,.18,.87,1.878,walnut,.07)
box(bx,6.36,.212,1.03,2.027,.156,oak,.011,true)
box(bx,7.379,.432,1.041,.064,.704,oak,.02)
for(let i=0;i<5;i++)box(bx,7.344,.49+.06*i,.99,.012,.012,walnut,.002)
box(bx,6.338,.369,.993,1.984,.212,linen,.059)
function pillow(x:number,d:number,y:number,w:number,l:number,h:number,m:Mat,angle:number,tilt:number){
 const obj=mesh(new RoundedBoxGeometry(w,h,l,10,.063),m,x,d,y)
 soften(obj,(u,v,z)=>{
 const a=u*2/w,b=v*2/l,k=Math.abs(a*b)
 return [u*(1-.044*(1-b*b)),v*(1-.061*(1-a*a)),z*(1.39-.47*a*a-.47*b*b)+.016*k*sin(39*u+27*v)+.006*sin(39*u-15*v)]
 })
 obj.rotation.set(tilt,angle,.027)
}
pillow(bx,7.079,.566,.717,.408,.159,linen,.039,.21)
pillow(-1.382,7.058,.702,.388,.434,.187,rust,.287,1.08)
pillow(-.948,7.122,.697,.406,.414,.175,jade,-.058,1.04)
// Draped cover with compressed edges and crumpled folds
function cover(x:number,d:number,y:number,w:number,l:number,drop:number,m:Mat,phase:number){
 const g=new THREE.PlaneGeometry(w,l,100,110)
 g.rotateX(-pi/2)
 const obj=mesh(g,m,x,d,y)
 obj.material.side=THREE.DoubleSide
 soften(obj,(u,v)=>{
 const t=Math.max(0,(u+x+.678)/(x+w/2+.678))
 const foot=phase===1?Math.max(0,(-v-l/2+.138)/.138):0
 const X=t>0?-.678-x+(.128+.019*(phase-1))*(1-(1-t)**3)+t*(.014*sin(26*(d+v))+.006*sin(54*(d+v))):u
 const a=sin(10*(d+v)+12*X), b=sin(29*X+5*(d+v)+2*sin((d+v)*8))
 const wrinkle=.009*a+.006*b+.004*sin(X*54+v*16+a)+.009*sin(18*(d+v)+5*X+b*.6)
 const h=wrinkle+.031*cos(3*X)-t**1.78*drop-.096*foot**2.6
 return [X,v+.017*sin(X*9+phase)+.008*b-.032*foot,h]
 })
}
cover(-1.002,6.067,.541,1.22,1.528,.305,jade,1)
cover(-1.002,5.71,.577,1.247,.429,.358,cloth('#c99559'),2)
pillow(-1.067,6.803,.552,.954,.203,.099,jade,.047,.025)
shade(-1.303,4.987,.002,.926,.954)
legs(-1.31,4.982,.22,.397,.392,walnut)
box(-1.31,4.982,.32,.504,.482,.252,oak,.007,true)
box(-1.31,4.982,.462,.54,.517,.036,ash,.006)
box(-1.052,4.982,.34,.017,.437,.154,ash,.004)
rod(-1.042,4.982,.34,-1.011,4.982,.34,.017,brass)
function book(x:number,d:number,y:number,w:number,l:number,h:number,m:Mat){
 box(x,d,y,w,l,h,paper)
 for(const s of [-1,1])box(x,d,y+s*h/2,w+.005,l+.006,.004,m)
 box(x+w/2,d,y,.011,l,h,m)
}
book(-1.23,4.904,.502,.198,.136,.039,'#485651')
book(-1.24,4.933,.537,.168,.124,.029,'#a9613a')
cyl(-1.366,5.053,.498,.105,.034,walnut)
cyl(-1.366,5.053,.601,.012,.23,brass)
cyl(-1.366,5.053,.775,.114,.214,warm,.156,42)
for(let i=0;i<14;i++)cyl(-1.366,5.053,.671+.016*i,.157-.0031*i,.002,luminous('#f8a858'))
light(-1.366,5.053,.786,'#ffa757',1.04,2.31)
shade(-1.645,6.34,.353,3.18,1.469,.68,1)
shade(-1.644,4.982,.325,1.019,.938,.5,1)
// Original screenprint series
function printArt(index:number){
 return texture(900,900,c=>{
 const dark=index===3
 c.fillStyle=dark?'#1a2945':['#e5c5a2','#dccfb4','#f2d6aa'][index];c.fillRect(0,0,900,900)
 c.fillStyle=dark?'#f69263':['#b54825','#cc7345','#be4e34'][index]
 c.beginPath();c.arc(300+index*91,338,179,0,2*pi);c.fill()
 for(let i=0;i<6;i++){
 c.beginPath();c.moveTo(-1,920)
 for(let j=0;j<=900;j+=3)c.lineTo(j,456+i*66+75*sin(j*.004+i*1.64+index)+17*sin(j*.015+i)+rnd()*3)
 c.lineTo(901,920);c.fillStyle=(dark?['#ba6062','#804962','#603a56','#372e54','#24233d','#121530']:['#df9e6a','#ac7353','#667974','#3b5b57','#304548','#233137'])[i];c.fill()
 }
 if(!dark){
 c.fillStyle='#302f2f';c.font='bold 29px sans-serif';c.fillText(['01   /   NAGANO','02   /   NIKKO','03   /   ASO'][index],46,67)
 for(let i=0;i<90000;i++){c.fillStyle=rnd()<.5?'#ffffff18':'#00000011';c.fillRect(rnd()*900,rnd()*900,2,2)}
 }else{
 for(let i=0;i<225;i++){c.fillStyle='#fffaea';c.fillRect(rnd()*900,rnd()*301,2,2)}
 c.font='49px sans-serif';c.fillText('22 : 14',57,123)
 }
 })
}
function sidePanel(x:number,d:number,y:number,w:number,h:number,m:Mat,dir=1){
 const a=mesh(new THREE.PlaneGeometry(w,h),m,x,d,y,false);a.rotation.y=dir*pi/2;return a
}
for(let i=0;i<2;i++){
 const d=5.863+i*.67
 shade(-1.646,d,1.347,.812,.964,.5,1)
 box(-1.623,d,1.423,.043,.579,.703,walnut,.005)
 box(-1.599,d,1.423,.007,.55,.675,paper)
 sidePanel(-1.593,d,1.425,.463,.553,surface('#ffffff',.85,0,printArt(i)))
}
box(1.622,4.705,1.666,.037,.437,.55,walnut)
box(1.601,4.705,1.666,.006,.405,.513,paper)
sidePanel(1.596,4.705,1.666,.341,.432,surface('#ffffff',.88,0,printArt(2)),-1)
// Resident's acoustic guitar
const gx=-1.437,gd=4.358
shade(gx,gd,.003,.542,.694)
block(gx,gd,.216,.422)
for(const [h,w] of [[.199,.397],[.417,.294]]){
 ball(gx,gd,h,.154,w,w,walnut)
 rod(gx+.068,gd,h,gx+.081,gd,h,w*.487,oak)
}
box(gx+.064,gd,.323,.031,.253,.192,oak,.011)
rod(gx+.081,gd,.352,gx+.093,gd,.352,.061,brass)
rod(gx+.093,gd,.352,gx+.096,gd,.352,.053,ink)
box(gx+.101,gd,.17,.014,.153,.029,walnut)
box(gx+.077,gd,.712,.045,.063,.563,walnut,.005)
box(gx+.071,gd,1.038,.046,.082,.139,oak,.011)
for(let i=0;i<14;i++)box(gx+.101,gd,.46+.027*i+.0007*i*i,.004,.064,.002,steel)
for(let i=0;i<6;i++){
 rod(gx+.111,gd-.022+i*.009,.17,gx+.111,gd-.022+i*.009,.981,.00085,steel)
 rod(gx+.075,gd-.055,1.002+.034*Math.floor(i/2),gx+.075,gd+.055,1.002+.034*Math.floor(i/2),.009,steel)
}
// TV unit, record collection and amplifier
shade(1.379,4.919,.003,1.284,2.256,.91)
shade(1.643,4.924,.339,2.12,1.03,.65,1)
legs(1.391,4.921,.115,.338,1.205,ink)
block(1.391,4.921,.438,1.334)
for(const y of [.122,.457])box(1.391,4.921,y,.438,1.334,.036,oak,.005)
for(const d of [4.272,4.694,5.151,5.567])box(1.391,d,.286,.421,.026,.313,oak)
box(1.59,4.921,.285,.022,1.319,.321,walnut)
const bookColors=['#233539','#a35335','#ce9950','#dbd5c5','#475765','#443730']
for(let i=0;i<10;i++){
 const h=.197+rnd()*.091,d=4.318+.034*i
 box(1.324,d,.14+h/2,.25,.032,h,bookColors[i%6],.002)
 box(1.198,d,.14+h*.82,.004,.029,.013,paper)
 box(1.198,d,.14+h*.183,.004,.029,.006,brass)
}
box(1.371,4.919,.195,.331,.419,.108,ink,.007)
rod(1.187,4.792,.192,1.217,4.792,.192,.032,steel)
box(1.203,4.953,.194,.01,.138,.024,'#13171a')
box(1.197,4.992,.194,.003,.031,.004,luminous('#4bdea3'))
box(1.378,5.352,.267,.344,.347,.246,linen,.011)
box(1.201,5.352,.307,.014,.092,.026,walnut,.006)
box(1.429,4.918,.842,.052,1.049,.616,ink,.008)
const off=texture(1024,512,c=>{
 const g=c.createLinearGradient(0,0,1000,300)
 for(const [i,v] of ['#111219','#343338','#16161b','#1c1b21','#353f54'].entries())g.addColorStop(i*.25,v)
 c.fillStyle=g;c.fillRect(0,0,1024,512)
 const gr=c.createRadialGradient(406,311,5,406,311,91);gr.addColorStop(0,'#d4865e65');gr.addColorStop(1,'#d4865e00')
 c.fillStyle=gr;c.fillRect(0,0,1024,512)
})
sidePanel(1.401,4.918,.842,1.027,.579,surface('#ffffff',.22,.23,off),-1)
ball(1.399,4.445,.545,.006,.006,.006,luminous('#f1361d'))
for(const s of [-1,1])for(const j of [-1,1])rod(1.431,4.918+s*.35,.557,1.431+j*.131,4.918+s*.39,.482,.009,ink)
plant(1.361,4.352,.476,.353)
box(1.25,4.762,.487,.051,.164,.024,ink,.011).rotation.y=.179
// Task desk
shade(1.312,6.544,.002,1.362,2.313,.81)
shade(1.644,6.544,.669,2.081,.342,.43,1)
legs(1.301,6.528,.71,.521,1.259,ink,.035)
box(1.301,6.528,.729,.637,1.361,.042,ash,.008,true)
box(1.532,6.547,.613,.036,1.27,.162,oak)
box(1.341,6.109,.348,.438,.434,.574,oak,.009)
for(let i=0;i<3;i++){
 box(1.112,6.109,.161+.187*i,.03,.422,.18,ash,.006)
 rod(1.086,6.033,.208+i*.187,1.086,6.181,.208+i*.187,.008,ink)
}
box(1.456,6.543,.762,.208,.238,.019,ink,.006)
box(1.504,6.543,.891,.048,.053,.267,ink,.007)
box(1.446,6.543,1.073,.047,.638,.378,ink,.008)
sidePanel(1.421,6.543,1.08,.615,.343,luminous('#ffffff',.93,printArt(3)),-1)
light(1.309,6.566,1.101,'#ffab91',.19,1.044)
box(1.171,6.476,.753,.351,.751,.006,'#3b4344',.003)
box(1.19,6.53,.768,.131,.371,.022,ink,.005)
for(let i=0;i<5;i++)for(let j=0;j<15;j++){
 if(i===0&&j>3&&j<11)continue
 box(1.144+i*.024,6.684-j*.022,.784,.02,.019,.015,j===0&&i===4?'#dd7451':'#767677',.003)
}
box(1.144,6.53,.784,.019,.153,.015,paper,.003)
ball(1.158,6.242,.777,.11,.061,.045,'#bcc0bc')
for(const d of [6.136,6.936]){
 box(1.468,d,.846,.138,.102,.188,walnut,.007)
 for(const [y,r] of [[.823,.037],[.899,.019]]){
 rod(1.389,d,y,1.401,d,y,r,ink)
 rod(1.387,d,y,1.391,d,y,.41*r,'#515057')
 }
}
cyl(1.157,6.973,.803,.046,.104,ceramic,.041)
cyl(1.157,6.973,.856,.041,.003,'#532d1c')
hoop(1.157,7.019,.805,.029,.006,ceramic).rotation.y=pi/2
shade(1.157,6.973,.751,.188,.163)
cyl(1.433,5.965,.768,.087,.031,'#526058')
rod(1.433,5.965,.775,1.483,5.965,1.219,.011,brass)
rod(1.483,5.965,1.219,1.208,6.017,1.316,.013,brass)
cyl(1.208,6.017,1.269,.037,.108,'#526058',.084)
cyl(1.208,6.017,1.214,.081,.007,glow)
light(1.208,6.017,1.173,'#ffd197',.49,1.73)
box(1.513,6.524,1.691,.266,1.273,.042,oak,.004)
for(const d of [6.044,6.992])rod(1.623,d,1.479,1.417,d,1.671,.013,ink)
for(let i=0;i<9;i++){
 const h=.163+rnd()*.086
 box(1.521,6.033+i*.037,1.712+h/2,.158,.035,h,bookColors[i%6])
 box(1.438,6.033+i*.037,1.746,.009,.026,.007,paper)
}
plant(1.519,6.91,1.715,.446)
box(1.482,6.517,1.786,.097,.219,.132,walnut,.009)
const time=texture(256,128,c=>{
 c.fillStyle='#221d1f';c.fillRect(0,0,256,128)
 c.fillStyle='#ff9455';c.font='65px monospace';c.fillText('22:14',28,87)
})
sidePanel(1.43,6.517,1.786,.195,.113,luminous('#fff',1.5,time),-1)
const cx=.748,cd=6.453
shade(cx,cd,.018,1.102,1.064)
block(cx,cd,.491,.513)
for(let i=0;i<5;i++){
 const x=cx+.291*cos(i*2*pi/5),d=cd+.291*sin(i*2*pi/5)
 rod(cx,cd,.128,x,d,.081,.018,ink)
 ball(x,d,.052,.074,.063,.074,ink)
}
cyl(cx,cd,.274,.039,.336,steel)
cyl(cx,cd,.196,.048,.201,ink)
box(cx,cd,.438,.465,.471,.105,cloth('#465352'),.05)
for(let i=-1;i<=1;i+=2){
 rod(cx-.127,cd+i*.163,.412,cx-.267,cd+i*.163,.852,.016,ink)
 rod(cx,cd+i*.244,.422,cx-.061,cd+i*.244,.643,.014,ink)
 box(cx,cd+i*.244,.661,.281,.051,.038,walnut,.015)
}
box(cx-.238,cd,.799,.112,.469,.411,cloth('#45615f'),.052).rotation.z=.148
// Curtain track and aluminium sliding windows
const sash=surface('#8e8681',.42,.344)
box(0,7.82,2.243,3.3,.15,.314,plaster)
for(const s of [-1,1]){
 box(s*1.431,7.82,1.047,.438,.15,2.094,plaster,0,true)
 box(s*1.214,7.817,1.044,.047,.174,2.088,sash)
}
for(let i=0;i<3;i++)box(0,7.752+i*.053,.026,2.455,.025,.052,sash,.003)
box(0,7.815,2.062,2.444,.147,.064,sash)
const glass=new THREE.MeshBasicMaterial({color:0xaec8ef,transparent:true,opacity:.078,depthWrite:false,side:THREE.DoubleSide})
for(const [x,d,w] of [[-.808,7.857,.798],[-.714,7.799,.81],[.993,7.856,.419]]){
 block(x,d,w,.041)
 for(const s of [-1,1])box(x+s*w/2,d,1.041,.039,.043,1.996,sash)
 for(const y of [.091,.837,2.01])box(x,d,y,w,.041,.051,sash)
 mesh(new THREE.PlaneGeometry(w,1.949),glass,x,d,1.041,false)
}
box(-.31,7.772,.946,.032,.034,.186,ink,.006)
rod(-.31,7.741,.885,-.31,7.741,1.004,.011,steel)
rod(-1.426,7.579,2.187,1.426,7.579,2.187,.018,walnut)
for(const s of [-1,1]){
 ball(1.426*s,7.579,2.187,.081,.067,.067,brass)
 for(let i=0;i<13;i++)hoop(s*(.759+i*.05),7.579,2.187,.03,.005,brass).rotation.y=pi/2
 for(const sheer of [true,false]){
 const m=cloth(sheer?'#f4f1eb':'#b39b85')
 m.side=THREE.DoubleSide
 if(sheer){m.transparent=true;m.opacity=.635;m.depthWrite=false}
 const g=new THREE.PlaneGeometry(1,1,153,50)
 const obj=mesh(g,m,0,sheer?7.69:7.58,1.096)
 soften(obj,(u,_v,y)=>{
 const q=.5+u,t=.5-y
 const pleat=q*2*pi*(sheer?8:6)+sin(y*5+q*7)*.38
 const edge=sheer?.528:.781
 const width=(1.501-edge)*(1-.266*Math.exp(-(((t-.574)*5)**2))+.053*t)
 return [s*(1.48-q*width),(.043+.009*t)*sin(pleat)+.011*sin(2*pleat)+.018*sin(3*q+t*6),y*2.133+.013*t*sin(pleat)]
 })
 }
 block(s*1.19,7.566,.754,.133)
}
plant(-.47,7.446,.01,.768)
block(-.47,7.446,.213,.219)
// Balcony
const concrete=cloth('#999796')
box(0,8.504,-.127,3.435,1.358,.169,concrete)
box(0,8.517,2.464,3.462,1.452,.135,concrete)
for(const s of [-1,1]){
 box(s*1.713,8.522,1.169,.126,1.437,2.464,concrete,0,true)
 cyl(s*1.533,8.963,1.182,.054,2.481,'#656775')
}
box(0,9.128,.103,3.302,.121,.32,concrete,0,true)
box(0,9.119,1.086,3.309,.08,.054,sash,.009)
box(0,9.119,.334,3.309,.046,.032,sash)
for(let i=0;i<=26;i++)box(-1.625+i*.125,9.119,.672,i%6?.017:.042,.039,.836,sash)
box(1.333,8.427,.316,.418,.78,.571,trim,.017,true)
for(let i=0;i<12;i++)box(1.12,8.433,.103+i*.037,.021,.653,.017,'#78757a')
plant(-1.168,8.877,-.042,.658)
block(-1.168,8.877,.227,.227)
light(.2,8.73,1.806,'#689cf8',.93,3.182)
// Layered night skyline with individual apartment lights
const skyTex=texture(2048,1024,c=>{
 const g=c.createLinearGradient(0,0,0,1024)
 for(const [p,col] of [[0,'#030617'],[.318,'#091532'],[.456,'#273d6a'],[.508,'#9d7a80'],[.571,'#182849'],[1,'#080c19']] as const)g.addColorStop(p,col)
 c.fillStyle=g;c.fillRect(0,0,2048,1024)
 for(let i=0;i<1400;i++){c.fillStyle='rgba(255,255,255,'+rnd()*.72+')';c.fillRect(rnd()*2048,rnd()*463,1,1)}
})
const sky=luminous('#ffffff',.73,skyTex)
sky.side=THREE.BackSide
scene.add(new THREE.Mesh(new THREE.SphereGeometry(96,48,32),sky))
const cityTextures=Array.from({length:9},(_,k)=>luminous('#ffffff',1.23,texture(512,1024,c=>{
 c.fillStyle=['#131b30','#1c2740','#26334a','#1f2943'][k%4];c.fillRect(0,0,512,1024)
 const rows=k%3===0?8:12,cols=k%2?5:7,h=1024/rows,w=512/cols
 for(let i=0;i<rows;i++){
 c.fillStyle='#0b1024a8';c.fillRect(0,h*i+h*.81,512,h*.1)
 for(let j=0;j<cols;j++){
 const on=rnd()<.34,x=j*w+w*.151,y=i*h+h*.19
 const l=['#ffcf8d','#bfdff7','#ffd6aa','#c68e64','#87abc9','#fff1c4'][Math.floor(rnd()*6)]
 if(on){c.shadowColor=l;c.shadowBlur=18}
 c.fillStyle=on?l:'#101933';c.fillRect(x,y,w*.676,h*.473)
 c.shadowBlur=0;c.fillStyle='#0a10268a';c.fillRect(x+w*.32,y,3,h*.48)
 c.fillRect(x,y,w*.676,h*rnd()*.19)
 }
 }
})))
const beacon=luminous('#ff3f2d',3)
for(let row=0;row<3;row++){
 for(let i=-6;i<=6;i++){
 const x=i*(row*3+8.5)+rnd()*6-2,d=24+row*18+rnd()*7
 const w=6+row*3+rnd()*4,l=6+rnd()*4
 const raw=-2+rnd()*4.64+row*(2+rnd()*7)
 const top=Math.abs(x)<7+row*3?[-2.6,.36,3.9][row]+raw*.079:raw
 const h=top+13+row*6
 const b=box(x,d,top-h/2,w,l,h,cityTextures[Math.floor(rnd()*9)])
 b.rotation.y=.39*rnd()-.195
 box(x,d,top+.47,w*.37,l*.412,.94,luminous('#171f32'))
 if(top>5){
 cyl(x,d,top+1.658,.053,2.821,luminous('#14182c'))
 ball(x,d,top+3.07,.16,.16,.16,beacon)
 }
 }
}
const streetLights=[luminous('#ffb467',2),luminous('#95ddff',2),luminous('#ffd6af',4)]
for(let i=0;i<101;i++)ball((rnd()-.5)*34,14+rnd()*6,-2-rnd()*3,.114,.114,.114,streetLights[i%3])
// Batch static opaque surfaces while keeping glass and shadows sortable.
const batches=new Map<THREE.Material,THREE.BufferGeometry[]>()
for(const p of parts){
 const m=p.material as THREE.Material
 if(m.transparent){scene.add(p);continue}
 p.updateMatrix()
 const g=p.geometry.index?p.geometry.toNonIndexed():p.geometry
 g.applyMatrix4(p.matrix)
 if(!batches.has(m))batches.set(m,[])
 batches.get(m)!.push(g)
}
for(const [m,list] of batches){
 const joined=mergeGeometries(list,false)
 const model=new THREE.Mesh(joined,m)
 model.castShadow=!(m instanceof THREE.MeshBasicMaterial)
 model.receiveShadow=model.castShadow
 scene.add(model)
 for(const g of list)g.dispose()
}
batches.clear();parts.length=0
renderer.shadowMap.autoUpdate=false
renderer.shadowMap.needsUpdate=true

let yaw=0,pitch=0,dirty=true
const keys=new Set<string>()
function teleport(n:number){
 camera.position.set(0,1.6,-[0,3.95,.48,6.65][n])
 yaw=n===3?pi:0
 pitch=-12*pi/180
 keys.clear();dirty=true
}
function resize(){
 camera.aspect=innerWidth/innerHeight
 camera.updateProjectionMatrix()
 renderer.setPixelRatio(Math.min(2,Math.sqrt(3840*2160/Math.max(1,innerWidth*innerHeight)),4096/Math.max(innerWidth,innerHeight)))
 renderer.setSize(innerWidth,innerHeight)
 dirty=true
}
const canvas=renderer.domElement
canvas.addEventListener('click',()=>{if(document.pointerLockElement!==canvas)void canvas.requestPointerLock()})
document.addEventListener('mousemove',e=>{
 if(document.pointerLockElement!==canvas)return
 yaw-=e.movementX*.0022
 pitch=THREE.MathUtils.clamp(pitch-e.movementY*.0022,-1.545,1.545)
 dirty=true
})
document.addEventListener('pointerlockchange',()=>keys.clear())
window.addEventListener('keydown',e=>{
 if(e.code==='KeyR')teleport(1)
 else if(/^(Digit|Numpad)[123]$/.test(e.code))teleport(Number(e.code.slice(-1)))
 else keys.add(e.code)
})
window.addEventListener('keyup',e=>keys.delete(e.code))
window.addEventListener('blur',()=>keys.clear())
window.addEventListener('resize',resize)
function free(x:number,d:number){
 for(const [a,b,c,e] of solid)if(x>a&&x<b&&d>c&&d<e)return false
 return true
}
function step(dt:number){
 const a=Number(keys.has('KeyD'))-Number(keys.has('KeyA')),b=Number(keys.has('KeyW'))-Number(keys.has('KeyS'))
 if(!a&&!b)return
 const p=camera.position,n=Math.max(1,Math.ceil(dt*3/.036)),v=dt*3/Math.hypot(a,b)/n
 const dx=(cos(yaw)*a-sin(yaw)*b)*v,dd=(sin(yaw)*a+cos(yaw)*b)*v
 for(let i=0;i<n;i++){
 if(free(p.x+dx,-p.z))p.x+=dx
 if(free(p.x,-p.z+dd))p.z-=dd
 }
 const depth=-p.z
 p.y=1.6-(p.x>-.51?.086*THREE.MathUtils.smoothstep(.9-depth,0,.18):0)-.042*THREE.MathUtils.smoothstep(depth,7.79,7.971)
 dirty=true
}
let previous=performance.now()
function draw(now:number){
 step(Math.min(.1,Math.max(0,(now-previous)/1000)))
 previous=now
 if(dirty){
 camera.rotation.set(pitch,yaw,0,'YXZ')
 renderer.render(scene,camera)
 dirty=false
 }
 requestAnimationFrame(draw)
}
teleport(1)
resize()
// Populate the static shadow atlas before presenting the first view.
camera.rotation.set(pitch,yaw,0,'YXZ')
renderer.render(scene,camera)
draw(performance.now())
console.log('Apartment ready');
