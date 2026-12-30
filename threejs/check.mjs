import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'

const site = fileURLToPath(new URL('../site/',import.meta.url))
const url = process.argv[2]
const server = url ? null : await preview({root:fileURLToPath(new URL('../',import.meta.url)),build:{outDir:site},preview:{host:'127.0.0.1',port:4176,strictPort:true}})
const base = url || 'http://127.0.0.1:4176/'
const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try {
  const page = await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e); console.error(e)})
  page.on('response',r=>{if(r.status()>=400) console.error(r.url(),r.status())})
  await page.goto(base)
  assert.equal(await page.locator('.card').count(),2)
  for(const engine of ['threejs','unity']){
    let ready=false
    page.on('console',m=>{
      if(m.text().includes('Lab ready')) ready=true
      if(m.type()==='error'){errors.push(m.text().slice(0,300)); console.error(m.location().url, errors.at(-1))}
    })
    await page.goto(base+engine+'/')
    const canvas = page.locator('canvas').first()
    await canvas.waitFor()
    if(engine==='unity'){
      for(let n=0;n<120 && !ready;n++) await page.waitForTimeout(500)
      assert.ok(ready,'Unity startup')
    }
    await page.waitForTimeout(2000)
    const shot=()=>page.screenshot({type:'jpeg',quality:90})
    await canvas.click()
    await page.waitForTimeout(600)
    const before=await shot()
    if(!url) await page.screenshot({path:site+engine+'.jpg',quality:90})

    await page.waitForTimeout(400)
    await page.keyboard.down('w')
    await page.waitForTimeout(1000)
    await page.keyboard.up('w')
    await page.waitForTimeout(300)
    const after=await shot()
    assert.ok(!before.equals(after),engine+' movement')
    await page.keyboard.down('r')
    await page.waitForTimeout(300)
    await page.keyboard.up('r')
    await page.waitForTimeout(700)
    const reset=await shot()
    console.log(engine,before.length,after.length,reset.length,'reset identical',before.equals(reset))
    assert.ok(before.equals(reset),engine+' reset')
  }
  assert.deepEqual(errors,[])
} finally {await browser.close(); await server?.close()}
