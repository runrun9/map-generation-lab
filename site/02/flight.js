// Shared flight instruments. Physics and gate passage are calculated by each engine.
(()=>{
const engine=location.pathname.includes('/unity/')?'Unity':'Three.js'
const other=engine==='Unity'?'Three.js':'Unity'
const gates=[[0,2,10],[-6,3.8,18],[-6,8.1,29],[0,4.5,40],[8,1.2,31],[8,3,12]]
const root=document.createElement('div')
root.id='cockpit'
root.innerHTML=`
<style>
#cockpit{position:fixed;inset:0;z-index:4;color:white;pointer-events:none;font:14px/1.5 system-ui,sans-serif;--ice:#67f7e6;--glass:#081720db;--edge:#c6edff3d;--pad:clamp(12px,2.2vw,32px)}
#cockpit *{box-sizing:border-box}
#cockpit [hidden],#cockpit.pilot .menu,#cockpit:not(.pilot) .inflight{display:none}
#cockpit .glass{position:absolute;background:var(--glass);border:1px solid var(--edge);border-radius:10px;padding:12px 18px}
#cockpit .strip{display:flex;align-items:center;gap:18px}
#cockpit nav{top:var(--pad);left:var(--pad);pointer-events:auto}
#cockpit a{color:white;text-decoration:none}
#cockpit a:hover{text-decoration:underline}
#cockpit b,#cockpit strong{color:var(--ice)}
#cockpit .stats{top:var(--pad);left:var(--pad)}
#cockpit .telemetry{bottom:var(--pad);left:var(--pad)}
#cockpit small{display:block;color:#bbced7;font-size:11px;letter-spacing:.08em}
#cockpit output{font:600 20px/1.4 ui-monospace,Consolas,monospace;font-variant-numeric:tabular-nums}
#cockpit .target{position:absolute;bottom:var(--pad);right:var(--pad);text-align:right}
#cockpit .tip{bottom:var(--pad);left:50%;transform:translateX(-50%);text-align:center;width:max-content;max-width:95%;padding:18px 28px}
#cockpit h2{margin:0 0 6px;font-size:20px}
#cockpit p{margin:5px 0;color:#e0eef1}
#cockpit kbd{font:600 13px monospace;border:1px solid #ffffff50;border-radius:4px;padding:2px 5px;color:white}
#cockpit .cross{position:absolute;top:50%;left:50%;width:8px;height:8px;border-radius:50%;background:white;box-shadow:0 0 0 1px #0008,0 0 6px #000;transform:translate(-50%,-50%)}
#cockpit .result{top:50%;left:50%;transform:translate(-50%,-50%);text-align:center;padding:24px 36px}
#cockpit .result output{display:block;font-size:36px}
#cockpit .radar{right:var(--pad);top:var(--pad);padding:7px;width:clamp(88px,9vw,138px)}
#cockpit svg{display:block;width:100%}
#cockpit .hit{position:absolute;inset:0;box-shadow:inset 0 0 64px #ff673bba;opacity:0;transition:opacity .28s}
#cockpit .hit.flash{opacity:1;transition:none}
#cockpit .call{position:absolute;top:23%;width:100%;text-align:center;color:var(--ice);font-weight:bold;text-shadow:0 1px 5px #000}
@media(max-width:720px),(max-height:480px){
#cockpit{font-size:12px}#cockpit .strip{gap:10px}#cockpit .glass{padding:7px 10px}#cockpit .radar{display:none}#cockpit output{font-size:15px}#cockpit .tip{padding:10px}#cockpit h2{font-size:15px}
}
</style>
<nav class="glass strip menu"><a href="../../#02">← 比較ページ</a><b>02　${engine}</b><a href="../${engine==='Unity'?'threejs':'unity'}/">${other} に切替 ↗</a></nav>
<div id="intro" class="glass tip menu" hidden>
<h2 id="prompt">画面をクリックして飛行開始</h2>
<p>水色のリングを順番に6つ通過。最初の移動で計測開始。</p>
<p><kbd>WASD</kbd> 移動　マウス 視点　<kbd>Space</kbd> 上昇　<kbd>Ctrl</kbd> 下降　<kbd>E</kbd> 加速</p>
<p><kbd>R</kbd> 再挑戦　<kbd>2</kbd> 高所　<kbd>3</kbd> 奥側　<kbd>Esc</kbd> 一時停止</p>
<p>前進しながら下降するときはWを先に押してください。Ctrlを先に押すとタブが閉じる場合があります。</p>
</div>
<div class="inflight">
<div class="hit"></div><div class="cross"></div>
<div class="glass stats strip"><div><small id="stage">リング</small><output id="passed"></output></div><div><small>タイム</small><output id="time"></output></div></div>
<div class="glass telemetry strip"><div><small>高度 m</small><output id="alt"></output></div><div><small>速度 m/s</small><output id="speed"></output></div><div><small>接触</small><output id="hits"></output></div></div>
<div class="glass target" id="target"><small id="gate"></small><strong id="guide"></strong></div>
<div class="glass radar">
<svg viewBox="-17 -2 34 54" aria-label="飛行経路と現在地">
<rect x="-15" y="0" width="30" height="50" rx=".5" fill="#173141" stroke="#89a0a6" stroke-width=".24"/>
<polyline points="0,47 ${gates.map(([x,,z])=>x+','+(50-z)).join(' ')}" fill="none" stroke="#ffffff6e" stroke-width=".32" stroke-dasharray=".9 .7"/>
${gates.map(([x,,z])=>'<circle cx="'+x+'" cy="'+(50-z)+'" r=".95"/>').join('')}
<path id="drone" d="M0 -2.2 1.6 1.6 0 .95 -1.6 1.6Z" fill="white" stroke="#122935" stroke-width=".2"/>
</svg></div>
<div class="call" id="call" role="status"></div>
<div class="glass result" id="finish" hidden><b>コース完走</b><output id="score"></output><p id="summary"></p><kbd>R</kbd> 再挑戦　<kbd>Esc</kbd> メニュー</div>
</div>`
document.body.append(root)
const el=Object.fromEntries([...root.querySelectorAll('[id]')].map(node=>[node.id,node]))
const dots=root.querySelectorAll('circle')
let last=-1,previousHits=0,messageTimer,hitTimer,heading=0
const format=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+(Math.floor(t*100)%6000/100).toFixed(2).padStart(5,'0')
document.addEventListener('pointerlockchange',()=>root.classList.toggle('pilot',!!document.pointerLockElement))
window.warehouseHUD=(x,y,z,speed,passed,time,view,locked,yaw,pitch,hits)=>{
  window.flight={x,y,z,speed,passed,time,view,locked,yaw,pitch,hits}
  el.intro.hidden=false
  el.prompt.textContent=time>0?'クリックして再開':'画面をクリックして飛行開始'
  el.stage.textContent=view===1?'リング':'下見'
  el.passed.textContent=view===1?passed+' / 6':'FREE'
  el.time.textContent=format(time)
  el.alt.textContent=y.toFixed(1)
  el.speed.textContent=speed.toFixed(1)
  el.hits.textContent=hits
  el.target.hidden=passed===6
  if(passed<6){
    const [gx,gy,gz]=gates[passed]
    const distance=Math.hypot(gx-x,gy-y,gz-z)
    heading=Math.atan2(gx-x,gz-z)*180/Math.PI-yaw
    el.gate.textContent=view===1?'次のリング 0'+(passed+1)+'　'+distance.toFixed(1)+' m':'自由飛行'
    el.guide.textContent=view===1?((Math.abs(yaw)<6?'正面':(yaw>0?'右 ':'左 ')+Math.round(Math.abs(yaw))+'°')+'　'+(Math.abs(gy-y)<.2?'水平':(gy>y?'↑ ':'↓ ')+Math.abs(gy-y).toFixed(1)+' m')):'R でスタートへ'
  }
  el.drone.setAttribute('transform','translate('+x+' '+(50-z)+') rotate('+heading+')')
  if(last!==passed){
    dots.forEach((d,i)=>d.setAttribute('fill',i===passed?'#67f7e6':i<passed?'#436471':'#b4cad1'))
    clearTimeout(messageTimer)
    el.call.textContent=passed&&passed<6?'GATE 0'+passed+'  ✓':''
    messageTimer=setTimeout(()=>el.call.textContent='',950)
    last=passed
  }
  if(hits>previousHits){
    const warning=root.querySelector('.hit')
    warning.classList.add('flash')
    clearTimeout(hitTimer)
    hitTimer=setTimeout(()=>warning.classList.remove('flash'),100)
  }
  previousHits=hits
  el.finish.hidden=passed!==6
  if(passed===6){
    el.score.textContent=format(time)
    el.summary.textContent='6 / 6　·　接触 '+hits+' 回'
  }
}
})()
