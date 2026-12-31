// Follow the gate centerlines using real keyboard input and the public flight instruments.
// This test never changes the camera, collision volumes, simulator or game state directly.
import {chromium} from 'playwright-core'
import {preview} from 'vite'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
const [engine='both',remote]=process.argv.slice(2)
const server=!remote&&await preview({root:fileURLToPath(new URL('../',import.meta.url)),build:{outDir:'site'},preview:{host:'127.0.0.1',port:4189,strictPort:true}})
const base=remote||'http://127.0.0.1:4189/'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const route=[[0,2,3],[0,2,10],[-6,3.8,18],[-6,8.1,29],[0,4.5,40],[8,1.2,31],[8,3,12]]
try{
for(const id of engine==='both'?['unity','threejs']:[engine]){
  const page=await browser.newPage({viewport:{width:360,height:204}})
  await page.goto(base+'02/'+id+'/')
  await page.waitForFunction(()=>window.flight&&document.querySelector('#load').hidden)
  await page.locator('canvas').first().click()
  await page.waitForFunction(()=>window.flight.locked===1)
  const state=()=>page.evaluate(()=>window.flight)
  let previous=await state(), pressed=new Set(),velocity=[0,0,0],last=-1
  const start=Date.now()
  const pos=f=>[f.x,f.y,f.z]
  while(Date.now()-start<100000){
    const f=await state()
    if(f.passed!==last){
      console.log(id,'passed',f.passed,'position',pos(f).map(n=>n.toFixed(2)),'hits',f.hits)
      last=f.passed
    }
    if(f.passed===6)break
    if(f.time>60)break
    const dt=f.time-previous.time
    if(dt>0) velocity=pos(f).map((n,i)=>(n-pos(previous)[i])/dt)
    const a=route[last],b=route[last+1],sign=Math.sign(b[2]-a[2])
    const predicted=pos(f).map((n,i)=>n+velocity[i]*.16)
    const zTarget=sign>0?Math.min(b[2]+.57,f.z+1.1):Math.max(b[2]-.57,f.z-1.1)
    const u=Math.min(1,Math.max(0,(zTarget-a[2])/(b[2]-a[2])))
    const wanted=[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,zTarget]
    const err=wanted.map((n,i)=>n-predicted[i])
    const next=new Set()
    for(const [i,neg,positive] of [[0,'a','d'],[1,'Control','Space'],[2,'s','w']]){
      if(Math.abs(err[i])>(i===2?.34:.13))next.add(err[i]>0?positive:neg)
    }
    for(const k of pressed)if(!next.has(k))await page.keyboard.up(k)
    for(const k of next)if(!pressed.has(k))await page.keyboard.down(k)
    pressed=next
    previous=f
    await page.waitForTimeout(30)
  }
  for(const k of pressed)await page.keyboard.up(k)
  const end=await state()
  console.log(id,end)
  assert.equal(end.passed,6)
  assert.ok(end.time>0)
  await page.waitForTimeout(500)
  assert.equal((await state()).time,end.time)
  assert.ok(await page.locator('#finish').isVisible())
  await page.keyboard.down('r')
  await page.waitForFunction(()=>window.flight.passed===0&&window.flight.time===0)
  await page.keyboard.up('r')
  await page.close()
}
}finally{await browser.close();if(server)await server.close()}
