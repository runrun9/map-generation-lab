// Run from repo root. Outputs aggregates and raw samples only. Chrome is local and uses software WebGL.
import {chromium} from 'playwright-core'
import {preview} from 'vite'
import {fileURLToPath} from 'node:url'
import {writeFile,mkdir,stat} from 'node:fs/promises'
import assert from 'node:assert/strict'
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,build:{outDir:'site'},preview:{host:'127.0.0.1',port:4193,strictPort:true}})
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const base='http://127.0.0.1:4193/'
const results={chrome:browser.version().split('.')[0],maps:{}}
try {
 await mkdir(root+'site/metrics',{recursive:true})
 for(let round=0;round<3;round++){
  const tests=['01/unity','01/threejs','02/unity','02/threejs']
  if(round===1)tests.reverse()
  for(const id of tests){
   const page=await browser.newPage({viewport:{width:640,height:360},deviceScaleFactor:1})
   page.setDefaultTimeout(90000)
   const files=new Set(),errors=[]
   page.on('response',r=>{if(r.url().startsWith(base)&&r.ok())files.add(new URL(r.url()).pathname)})
   page.on('pageerror',e=>errors.push(e.message))
   await page.addInitScript(()=>{
     // Only count actual draw submissions. A reset each frame also refreshes on-demand scenes.
     let calls=0,triangles=0,previous=0
     const frames=[]
     for(const method of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
       const proto=WebGL2RenderingContext.prototype
       const orig=proto[method]
       proto[method]=function(...args){
         const count=args[method.startsWith('drawArrays')?2:1]
         const instances=method.endsWith('Instanced')?args.at(-1):1
         calls++
         triangles+=instances*(args[0]===4?Math.floor(count/3):[5,6].includes(args[0])?Math.max(0,count-2):0)
         return orig.apply(this,args)
       }
     }
     function frame(t){
       if(!window.readyMs&&triangles>100&&document.querySelector('#load')?.hidden)window.readyMs=performance.now()
       if(calls>0&&window.measuring){
         if(previous)frames.push([t-previous,calls,triangles])
         previous=t
       }
       calls=0;triangles=0
       if(window.measuring||(!window.readyMs&&document.querySelector('#load')?.hidden))window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyR',key:'r'}))
       requestAnimationFrame(frame)
     }
     requestAnimationFrame(frame)
     window.framesMeasured=frames
   })
   await page.goto(base+id+'/')
   await page.waitForFunction(()=>window.readyMs>0,null,{timeout:20000})
   const info=await page.evaluate(()=>{
     const gl=document.querySelector('canvas').getContext('webgl2')
     const ext=gl.getExtension('WEBGL_debug_renderer_info')
     return [gl.drawingBufferWidth,gl.drawingBufferHeight,ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)]
   })
   assert.deepEqual(info.slice(0,2),[1280,720])
   assert.match(info[2],/SwiftShader/)
   await page.waitForTimeout(1100)
   await page.evaluate(()=>window.measuring=true)
   await page.waitForFunction(()=>window.framesMeasured.length>=42)
   const {frames,ms}=await page.evaluate(()=>({frames:window.framesMeasured.slice(12,42),ms:Math.round(window.readyMs)}))
   assert.deepEqual(errors,[])
   let bytes=0
   for(const path of files)bytes+=(await stat(root+'site'+path+(path.endsWith('/')?'index.html':''))).size
   const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)]
   const sample={ms,bytes,calls:median(frames.map(f=>f[1])),triangles:median(frames.map(f=>f[2])),fps:+(30000/frames.reduce((n,f)=>n+f[0],0)).toFixed(1)}
   console.log(round,id,sample)
   assert.ok(sample.triangles>100)
   ;(results.maps[id]??=[]).push(sample)
   await page.close()
  }
 }
 await writeFile(root+'site/metrics/benchmark.json',JSON.stringify(results,null,2)+'\n')
}finally{await browser.close();await server.close()}
