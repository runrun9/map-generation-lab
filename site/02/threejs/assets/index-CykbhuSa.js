(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))t(e);new MutationObserver(e=>{for(let n of e)if(n.type===`childList`)for(let e of n.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&t(e)}).observe(document,{childList:!0,subtree:!0});function t(e){var t;if(e.ep)return;e.ep=!0;let n=(t={},e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t);fetch(e.href,n).catch(()=>{})}})();{let e=location.pathname.includes(`/unity/`)?`Unity`:`Three.js`,t=e===`Unity`?`Three.js`:`Unity`,n=[[0,2,10],[-6,3.8,18],[-6,8.1,29],[0,4.5,40],[8,1.2,31],[8,3,12]],r=document.createElement(`div`);r.id=`cockpit`,r.innerHTML=`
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
<nav class="glass strip menu"><a href="../../#02">← 比較ページ</a><b>02　${e}</b><a href="../${e===`Unity`?`threejs`:`unity`}/">${t} に切替 ↗</a></nav>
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
<polyline points="0,47 ${n.map(([e,,t])=>e+`,`+(50-t)).join(` `)}" fill="none" stroke="#ffffff6e" stroke-width=".32" stroke-dasharray=".9 .7"/>
${n.map(([e,,t])=>`<circle cx="`+e+`" cy="`+(50-t)+`" r=".95"/>`).join(``)}
<path id="drone" d="M0 -2.2 1.6 1.6 0 .95 -1.6 1.6Z" fill="white" stroke="#122935" stroke-width=".2"/>
</svg></div>
<div class="call" id="call" role="status"></div>
<div class="glass result" id="finish" hidden><b>コース完走</b><output id="score"></output><p id="summary"></p><kbd>R</kbd> 再挑戦　<kbd>Esc</kbd> メニュー</div>
</div>`,document.body.append(r);let i=Object.fromEntries([...r.querySelectorAll(`[id]`)].map(e=>[e.id,e])),a=r.querySelectorAll(`circle`),o=-1,s=0,c,l,u=0,d=e=>String(Math.floor(e/60)).padStart(2,`0`)+`:`+(Math.floor(e*100)%6e3/100).toFixed(2).padStart(5,`0`);document.addEventListener(`pointerlockchange`,()=>r.classList.toggle(`pilot`,!!document.pointerLockElement)),window.warehouseHUD=(e,t,f,p,m,h,g,_,v,y,b)=>{if(window.flight={x:e,y:t,z:f,speed:p,passed:m,time:h,view:g,locked:_,yaw:v,pitch:y,hits:b},i.intro.hidden=!1,i.prompt.textContent=h>0?`クリックして再開`:`画面をクリックして飛行開始`,i.stage.textContent=g===1?`リング`:`下見`,i.passed.textContent=g===1?m+` / 6`:`FREE`,i.time.textContent=d(h),i.alt.textContent=t.toFixed(1),i.speed.textContent=p.toFixed(1),i.hits.textContent=b,i.target.hidden=m===6,m<6){let[r,a,o]=n[m],s=Math.hypot(r-e,a-t,o-f);u=Math.atan2(r-e,o-f)*180/Math.PI-v,i.gate.textContent=g===1?`次のリング 0`+(m+1)+`　`+s.toFixed(1)+` m`:`自由飛行`,i.guide.textContent=g===1?(Math.abs(v)<6?`正面`:(v>0?`右 `:`左 `)+Math.round(Math.abs(v))+`°`)+`　`+(Math.abs(a-t)<.2?`水平`:(a>t?`↑ `:`↓ `)+Math.abs(a-t).toFixed(1)+` m`):`R でスタートへ`}if(i.drone.setAttribute(`transform`,`translate(`+e+` `+(50-f)+`) rotate(`+u+`)`),o!==m&&(a.forEach((e,t)=>e.setAttribute(`fill`,t===m?`#67f7e6`:t<m?`#436471`:`#b4cad1`)),clearTimeout(c),i.call.textContent=m&&m<6?`GATE 0`+m+`  ✓`:``,c=setTimeout(()=>i.call.textContent=``,950),o=m),b>s){let e=r.querySelector(`.hit`);e.classList.add(`flash`),clearTimeout(l),l=setTimeout(()=>e.classList.remove(`flash`),100)}s=b,i.finish.hidden=m!==6,m===6&&(i.score.textContent=d(h),i.summary.textContent=`6 / 6　·　接触 `+b+` 回`)}}var e=`modulepreload`,t={},n={},r=function(e,t,n){if(t in e)return e[t];let r=n();if(!r){e[t]=void 0;return}let i=r.then(()=>{e[t]=void 0},n=>{throw delete e[t],n});return e[t]=i,i};(function(i,a,o){let s=Promise.resolve();if(a&&a.length>0){let i,c=document.querySelector(`meta[property=csp-nonce]`),l=c?.nonce||c?.getAttribute(`nonce`);s=function(e){return Promise.all(e.map(e=>Promise.resolve(e).then(e=>({status:`fulfilled`,value:e}),e=>({status:`rejected`,reason:e}))))}(a.map(a=>{var s;a=function(e,t){return new URL(e,t).href}(a,o);let c=(s=a,import.meta.resolve?new URL(import.meta.resolve(s)):new URL(s,import.meta.url)),u=c.pathname.endsWith(`.css`);return r(t,c.href,()=>{if(i===void 0){i={all:new Set,styles:new Set};let e=document.getElementsByTagName(`link`);for(let t=e.length-1;t>=0;t--){let n=e[t];i.all.add(n.href),n.rel===`stylesheet`&&i.styles.add(n.href)}}let t=u?i.styles:i.all,r=u?n[c.href]:void 0;if(!r&&t.has(c.href))return;let a=document.createElement(`link`);if(a.rel=u?`stylesheet`:e,u||(a.as=`script`),a.crossOrigin=``,a.href=c.href,l&&a.setAttribute(`nonce`,l),r&&delete n[c.href],r?.isConnected?r.replaceWith(a):document.head.appendChild(a),u)return new Promise((e,t)=>{let r=i=>{a.removeEventListener(`load`,r),a.removeEventListener(`error`,r),i.type===`error`?(n[c.href]=a,t(Error(`Unable to preload CSS for ${c}`))):e(i)};a.addEventListener(`load`,r),a.addEventListener(`error`,r)})})}).filter(e=>e!==void 0))}function c(e){let t=new Event(`vite:preloadError`,{cancelable:!0});if(t.payload=e,window.dispatchEvent(t),!t.defaultPrevented)throw e}return s.then(e=>{for(let t of e||[])t.status===`rejected`&&c(t.reason);return i().catch(c)})})(()=>import(`./warehouse-CgBkIx6t.js`),[],import.meta.url).then(loaded).catch(failed);