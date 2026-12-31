// Run from repository root. Optional arguments: engine, public URL, output folder.
import {chromium} from 'playwright-core'
import {preview} from 'vite'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {mkdir,writeFile} from 'node:fs/promises'
const [engine='both',remote,folder='site/01']=process.argv.slice(2)
const local = !remote || remote==='local'
const server = local && await preview({root:fileURLToPath(new URL('../',import.meta.url)),build:{outDir:'site'},preview:{host:'127.0.0.1',port:4183,strictPort:true}})
const base = local?'http://127.0.0.1:4183/':remote
const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
try {
  if(local) await mkdir('.validation',{recursive:true})
  const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:local?2:1})
  page.setDefaultTimeout(90000)
  page.on('pageerror',err=>{errors.push(err.message); console.error(err)})
  page.on('response',r=>{if(r.status()>=400) errors.push(r.status()+' '+r.url())})
  let ready=false
  page.on('console',m=>{
    if(m.text().includes('Apartment ready'))ready=true
    if(m.type()==='error') {errors.push(m.text().slice(0,400)); if(errors.length<=5)console.error(errors.at(-1))}
  })
  async function checkHome(){
    await page.goto(base+'#01')
    for(const view of [2,3,1]){
      await page.locator('[data-view="'+view+'"]').click()
      await page.waitForFunction(n=>[...document.querySelectorAll('.pair img')].filter(el=>el.complete&&el.naturalWidth===3840&&el.naturalHeight===2160&&el.src.endsWith('-'+n+'.jpg')).length===2,view)
    }
    await page.locator('#mode').click()
    assert.ok(await page.locator('#divider').isVisible())
    await page.locator('#mode').click()
    if(local) await page.screenshot({path:'.validation/01-home.jpg',quality:90})
  }
  for(const id of engine==='both'?['threejs','unity']:[engine]){
    if(local)await page.setViewportSize({width:1920,height:1080})
    ready=false
    await page.goto(base+'01/'+id+'/')
    const canvas=page.locator('canvas').first()
    await canvas.waitFor({timeout:90000})
    for(let n=0;n<180&&!ready&&!errors.length;n++)await page.waitForTimeout(500)
    assert.ok(ready,id+' failed to start '+errors.slice(0,2))
    await page.locator('#load').waitFor({state:'hidden'})
    await page.waitForTimeout(1500)
    await canvas.click()
    await page.waitForTimeout(900)
    await page.waitForFunction(()=>!!document.pointerLockElement,null,{timeout:30000})
    const snap=()=>page.screenshot({type:'jpeg',quality:97,timeout:90000})
    async function press(key,ms=450) {
      await page.keyboard.down(key)
      await page.waitForTimeout(ms)
      await page.keyboard.up(key)
      await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))))
      await page.waitForTimeout(1200)
    }
    const size=await canvas.evaluate(c=>[c.width,c.height])
    console.log(id,'drawing buffer',size)
    assert.deepEqual(size,local?[3840,2160]:[2560,1440])
    if(local) await mkdir(folder,{recursive:true})
    const views=[]
    for(const key of ['1','2','3']){
      await press(key)
      const data=await snap()
      if(local) assert.deepEqual([data[0],data[1]],[255,216])
      if(local) await writeFile(folder+'/'+id+'-'+key+'.jpg',data)
      console.log(id,key,data.length)
      views.push(data)
    }
    assert.equal(new Set(views.map(x=>x.toString('base64'))).size,3)
    await press('r')
    const reset=await snap()
    if(local) await writeFile('.validation/'+id+'-reset.jpg',reset)
    console.log(id,'reset identical',views[0].equals(reset))
    // Tiny color rounding differences can change an entire compressed file.
    async function difference(a,b){
      if(a.equals(b))return 0
      return page.evaluate(async values=>{
        const canvas=document.createElement('canvas')
        canvas.width=1280;canvas.height=720
        const context=canvas.getContext('2d',{willReadFrequently:true})
        const frames=[]
        for(const data of values){
          const img=new Image()
          img.src='data:image/jpeg;base64,'+data
          await img.decode()
          context.drawImage(img,0,0,1280,720)
          frames.push(context.getImageData(0,0,1280,720).data)
        }
        let sum=0
        for(let i=0;i<frames[0].length;i++)sum+=Math.abs(frames[0][i]-frames[1][i])
        return sum/(1280*720*3)
      },[a.toString('base64'),b.toString('base64')])
    }
    const diff=await difference(reset,views[0])
    console.log(id,'mean reset error (0–255)',diff)
    assert.ok(diff<0.05,id+' reset')
    // Use a smaller viewport for walking tests on software renderers.
    if(local){
      await page.setViewportSize({width:800,height:450})
      await press('r')
    }
    const start=await snap()
    await press('w',1200)
    assert.ok(await difference(start,await snap())>1,id+' movement')
    await page.mouse.move(630,260,{steps:5})
    await page.waitForTimeout(1200)
    const turned=await snap()
    await page.mouse.move(700,350,{steps:5})
    await page.waitForTimeout(1200)
    assert.ok(await difference(turned,await snap())>1,id+' look')
    if(local){
      await press('2')
      await press('w',14000)
      const balcony=await snap()
      await writeFile('.validation/'+id+'-balcony.jpg',balcony)
      await press('w',1000)
      assert.ok(await difference(balcony,await snap())<0.05,id+' balcony barrier')
    }
    await page.goto('about:blank')
  }
  if(engine==='both'){
    await page.setViewportSize({width:1280,height:720})
    await checkHome()
  }
  assert.deepEqual(errors.slice(0,5),[])
}finally{await browser.close();if(server)await server.close()}
