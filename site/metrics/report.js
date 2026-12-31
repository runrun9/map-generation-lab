// Keep generation effort, measured rendering workload and functional checks separate.
const el=id=>document.getElementById(id)
const repo='https://github.com/runrun9/map-generation-lab/'
const fmt=n=>n.toLocaleString('ja-JP')
const median=values=>[...values].sort((a,b)=>a-b)[1]
const engines=['unity','threejs']
function table(title,rows){
  return '<table aria-label="'+title+'"><thead><tr><th scope="col">項目</th><th scope="col">Unity</th><th scope="col">Three.js</th></tr></thead><tbody>'+
    rows.map(([key,left,right,cls=''])=>'<tr class="'+cls+'"><th scope="row">'+key+'</th><td>'+left+'</td><td>'+right+'</td></tr>').join('')+'</tbody></table>'
}
const reports={
 '01':{
   size:['床面積（目安25㎡）','25.25 ㎡','25.67 ㎡'],
   test:['玄関からベランダ','到達','到達'],
   basis:'床面積は内寸の幅と奥行から求めた概算で、間仕切りを含み、ベランダを除きます。玄関から前進してベランダの手すりで止まることを確認しました。'
 },
 '02':{
   size:['指定寸法との一致','3 / 3','3 / 3'],
   test:['リング6個の通過','無接触で完走','無接触で完走'],
   basis:'倉庫の幅30m・奥行50m・高さ10mの3項目を照合しました。飛行結果はキー操作でリングを順に通過した各1回のテストです。'
 }
}
let data
function renderReport(){
  el('metric-id').textContent='EXPERIMENT '+experiment+'　/　'+document.querySelector('h1').textContent
  el('evidence').href=repo+'tree/main/results/'+experiment
  const r=reports[experiment]
  el('basis').textContent=r.basis
  if(!data)return
  const {usage,benchmark}=data
  const [a,b]=engines.map(engine=>usage[experiment][engine].total)
  const bar=n=>fmt(n)+'<span aria-hidden="true" class="meter"><i style="width:'+100*n/Math.max(a,b)+'%"></i></span>'
  const stat=(name,key,format)=>[name,...engines.map(engine=>format(median(benchmark.maps[experiment+'/'+engine].map(v=>v[key]))))]
  el('checks').innerHTML=table('実験'+experiment+'の比較',[
    ['トークン使用量',bar(a),bar(b),'total'],
    r.size,r.test,
    stat('起動時間','ms',n=>(n/1000).toFixed(2)+' 秒'),
    stat('描画速度','fps',n=>n.toFixed(1)+' fps')
  ])
  el('insight').textContent='この実験でThree.jsが使ったトークンは、Unityより'+((a-b)/a*100).toFixed(1)+'%少なくなりました。'
  const totals=engines.map(engine=>fmt(usage['01'][engine].total+usage['02'][engine].total))
  el('combined').textContent='2実験の合計はUnityが'+totals[0]+'、Three.jsが'+totals[1]+'トークンです。'
  el('perf-note').textContent='Chrome '+benchmark.chrome+'・SwiftShader・1280 × 720で各3回測定した中央値です。ローカルでページを開いてから最初のシーンを検出するまでを起動時間とし、初期視点で12フレームの準備後に30フレームの描画速度を測定しました。'
}
window.addEventListener('hashchange',renderReport)
renderReport()
Promise.all(['usage','benchmark'].map(async key=>{
  const response=await fetch('./metrics/'+key+'.json')
  if(!response.ok)throw new Error(key)
  return response.json()
})).then(([usage,benchmark])=>{data={usage,benchmark};renderReport()}).finally(()=>{
  if(location.hash.endsWith('-metrics'))el('metrics').scrollIntoView()
}).catch(()=>{
  el('checks').textContent='データを読み込めませんでした。再読み込みしてください。'
})
