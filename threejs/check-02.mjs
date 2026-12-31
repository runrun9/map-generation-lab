// Run from the repo root: node threejs/check-02.mjs [both|unity|threejs] [local|first|URL]
import {chromium} from 'playwright-core'
import {preview} from 'vite'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {mkdir,writeFile} from 'node:fs/promises'
const [engine='both',target='local']=process.argv.slice(2)
const first=target==='first', local=first||target==='local', large=local&&!first
const port=engine==='unity'?4185:4186
const server=local && await preview({root:fileURLToPath(new URL('../',import.meta.url)),build:{outDir:'site'},preview:{host:'127.0.0.1',port,strictPort:true}})
const base=local?'http://127.0.0.1:'+port+'/':target
const folder=first?'results/02/first':'site/02'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
const engines=engine==='both'?['threejs','unity']:[engine]
try{
 if(local){await mkdir(folder,{recursive:true});await mkdir('.validation',{recursive:true})}
 for(const id of engines){
  const page=await browser.newPage({viewport:large?{width:1920,height:1080}:{width:1280,height:720},deviceScaleFactor:large?2:1})
  page.setDefaultTimeout(80000)
  let clear=false
  page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  page.on('console',m=>{
   const text=m.text().slice(0,300)
   if(text.trim()==='Route clear')clear=true
   if(m.type()==='error')errors.push(text)
   if(errors.length<=4 && (['warning','error'].includes(m.type())||/Route|Warehouse ready/.test(text))) console.log(id,text)
  })
  await page.goto(base+'02/'+id+'/')
  await page.waitForFunction(()=>window.flight&&document.querySelector('#load').hidden)
  const wait=ms=>page.waitForTimeout(ms)
  const state=()=>page.evaluate(()=>window.flight)
  const frames=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))))
  const canvas=page.locator('canvas').first()
  await canvas.click()
  await page.waitForFunction(()=>document.pointerLockElement&&window.flight.locked===1)
  const press=async(key,ms=360)=>{
    await page.keyboard.down(key)
    await wait(ms)
    await frames()
    await page.keyboard.up(key)
    await frames()
  }
  const size=await canvas.evaluate(c=>[c.width,c.height])
  console.log(id,'buffer',size)
  assert.deepEqual(size,large?[3840,2160]:[2560,1440])
  const positions=[[0,2,3],[-8,8.1,6],[8,3,46]]
  await page.addStyleTag({content:'#cockpit{visibility:hidden}'})
  for(const n of [1,2,3]){
    await press(String(n))
    const f=await state()
    assert.equal(f.view,n)
    const [x,y,z]=positions[n-1]
    assert.ok(Math.hypot(f.x-x,f.y-y,f.z-z)<.02)
    if(local){
     const shot=await page.screenshot({type:'jpeg',quality:large?96:94})
     await writeFile(folder+'/'+id+'-'+n+'.jpg',shot)
     console.log(id,n,shot.length)
    }
  }
  await page.addStyleTag({content:'#cockpit{visibility:visible}'})
  await page.setViewportSize({width:640,height:360})
  await press('r')
  if(local)await page.screenshot({path:'.validation/02-'+id+'-hud.jpg',quality:90})
  assert.ok(clear,id+' route check')
  assert.equal((await state()).passed,0)
  await page.keyboard.down('w')
  await page.waitForFunction(()=>window.flight.passed===1,null,{timeout:40000})
  await page.keyboard.up('w')
  await frames()
  const gate=await state()
  console.log(id,'gate 1',gate)
  assert.ok(gate.time>0&&gate.hits===0)
  await press('r')
  await press('Space')
  assert.ok((await state()).y>2.05,'climb')
  await page.keyboard.down('Control')
  await page.waitForFunction(()=>window.flight.hits>0,null,{timeout:40000})
  await page.keyboard.up('Control')
  const floor=await state()
  assert.ok(floor.y>=.18&&floor.y<1,'floor')
  await press('r')
  await page.keyboard.down('e')
  await page.keyboard.down('d')
  await page.waitForFunction(()=>window.flight.speed>6.1,null,{timeout:15000})
  await page.keyboard.up('d')
  await page.keyboard.up('e')
  await frames()
  assert.ok((await state()).x>0,'strafe')
  await press('r')
  await page.mouse.move(345,180,{steps:4})
  await page.mouse.move(406,212,{steps:4})
  await frames()
  const turn=await state()
  assert.ok(Math.abs(turn.yaw)>1&&Math.abs(turn.pitch)>1,'look')
  await press('r')
  const reset=await state()
  assert.equal(reset.time+reset.hits+reset.passed+reset.speed,0)
  await press('w')
  await page.evaluate(()=>document.exitPointerLock())
  await page.waitForFunction(()=>!window.flight.locked,null,{timeout:5000})
  const paused=await state()
  await wait(450)
  assert.equal((await state()).time,paused.time)
  await wait(900)
  await canvas.click()
  await page.waitForFunction(t=>window.flight.locked===1&&window.flight.time>t,paused.time,{timeout:10000})
  console.log(id,'controls, contact, reset, pause and resume OK')
  await page.close()
 }
 if(engine==='both'&&!first){
  const page=await browser.newPage({viewport:{width:1280,height:820}})
  await page.goto(base)
  for(const n of ['02','01','02']){
    await page.locator('.switch a[href="#'+n+'"]').click()
    for(const v of [2,3,1]){
      await page.locator('[data-view="'+v+'"]').click()
      await page.waitForFunction(([n,v])=>[...document.querySelectorAll('.pair img')].filter(i=>i.complete&&i.naturalWidth===3840&&i.src.includes('/'+n+'/')&&i.src.endsWith('-'+v+'.jpg')).length===2,[n,v],{timeout:60000})
    }
    for(const id of engines)assert.equal(await page.locator('.pair a[href="./'+n+'/'+id+'/"]').count(),1)
    await page.locator('#mode').click()
    await page.locator('#divider').press('End')
    await page.locator('#divider').press('Home')
    await page.locator('#mode').click()
  }
  if(local)await page.screenshot({path:'.validation/02-home.jpg',quality:92})
  await page.setViewportSize({width:390,height:812})
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  console.log('Comparison OK')
 }
 assert.deepEqual(errors.slice(0,4),[])
}finally{await browser.close();if(server)await server.close()}
