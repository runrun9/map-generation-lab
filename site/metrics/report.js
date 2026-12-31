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
   file:'Apartment',
   rows:[
    ['内寸の概算（幅 × 奥行）','3.30 × 7.65 m','3.30 × 7.78 m'],
    ['床面積の概算','25.25 ㎡','25.67 ㎡'],
    ['目安の25㎡との差','+1.0%','+2.7%'],
    ['天井高','2.40 m','2.40 m'],
    ['マットレス（幅 × 長さ）','99 × 198 cm','99 × 198 cm'],
    ['玄関から見たベッドの位置','右側','左側'],
    ['指定の3視点への切り替え','3 / 3','3 / 3'],
    ['玄関からベランダまで移動','到達','到達'],
    ['手すりで停止・Rで復帰','確認済み','確認済み']
   ],
   basis:'ベランダを除く内寸の概算から幅×奥行で計算。間仕切りの面積は含みます。マットレスは形状生成時の指定値をcm単位で丸めました。Chromeで3視点を撮影し、玄関で前進を続けてベランダ到達と停止を確認。すべての家具の当たり判定を検証したわけではありません。'
 },
 '02':{
   file:'Warehouse',
   rows:[
    ['内寸（幅 × 奥行 × 高さ）','30 × 50 × 10 m','30 × 50 × 10 m'],
    ['ラックの列数','4 列','8 列'],
    ['ラックの区画数（横方向）','22 区画','25 区画'],
    ['フォークリフト','3 台','3 台'],
    ['減速時の惰性距離（概算）','1.18 m','0.85 m'],
    ['リング間の経路検査','6 / 6','6 / 6'],
    ['順番に通過したリング','6 / 6','6 / 6'],
    ['完走テストでの接触','0 回','0 回'],
    ['一時停止・再開・再挑戦','確認済み','確認済み']
   ],
   basis:'ラックは個別の番号が付いた列と、各列を横に分ける区画を集計。段数は含みません。惰性距離は水平に6m/sで飛び、入力を離してから衝突せず止まるまでの計算値です。Unityは6÷5.08、Three.jsは6÷（180×（exp(6.9÷180)−1））で近似しました。経路はスタートから各リングまでを半径0.9mで約10cmごとに検査。完走記録はキー入力で6つを順に通過した1試行の結果です。'
 }
}
let data,combined=false
function renderTokens(){
  const ids=combined?['01','02']:[experiment]
  const totals=engines.map(engine=>{
    const sum=key=>ids.reduce((n,id)=>n+data.usage[id][engine][key],0)
    const input=sum('input'),cached=sum('cached'),output=sum('output')
    return {input,cached,uncached:input-cached,output,total:input+output}
  })
  const [a,b]=totals.map(v=>v.total)
  const row=(label,key)=>[label,...totals.map(t=>fmt(t[key]))]
  const bar=n=>fmt(n)+'<span aria-hidden="true" class="meter"><i style="width:'+100*n/Math.max(a,b)+'%"></i></span>'
  const label=combined?'実験01＋02':'実験'+experiment
  el('tokens').innerHTML=table(label+'の使用トークン数',[
    ['合計',bar(a),bar(b),'total'],
    row('入力','input'),row('うちキャッシュ済み','cached'),row('うちキャッシュなし','uncached'),row('出力','output')
  ])+'<p class="insight">'+label+'では、Three.js の合計が Unity より '+fmt(a-b)+' トークン（'+((a-b)/a*100).toFixed(1)+'%）少なくなりました。</p>'
  el('single').setAttribute('aria-pressed',String(!combined))
  el('combined').setAttribute('aria-pressed',String(combined))
}
function renderReport(){
  const r=reports[experiment]
  combined=false
  el('metric-id').textContent='EXPERIMENT '+experiment+'　/　'+document.querySelector('h1').textContent
  el('scope').textContent='公開版の寸法・配置と、同じ手順で確認した動作を比較します。見た目や操作の好みは採点していません。'
  el('checks').innerHTML=table('仕様と動作',r.rows)
  el('basis').textContent=r.basis
  el('evidence').href=repo+'tree/main/results/'+experiment
  el('sourceUnity').href=repo+'blob/main/unity/Assets/'+r.file+'.cs'
  el('sourceThree').href=repo+'blob/main/threejs/src/'+r.file.toLowerCase()+'.ts'
  el('tests').href=repo+'blob/main/threejs/check-'+experiment+'.mjs'
  if(!data)return
  renderTokens()
  const perf=data.benchmark
  el('perf-note').textContent='Chrome '+perf.chrome+'・SwiftShader（ソフトウェア描画）・1280 × 720、各3回の中央値。GPU使用時のFPSや通信時間とは異なります。'
  const stat=(name,key,format)=>[name,...engines.map(engine=>format(median(perf.maps[experiment+'/'+engine].map(v=>v[key]))))]
  el('perf').innerHTML=table('起動と描画の実測値',[
    stat('起動ファイル合計','bytes',n=>(n/1e6).toFixed(2)+' MB'),
    stat('初期描画の検出まで','ms',n=>(n/1000).toFixed(2)+' 秒'),
    stat('再描画速度','fps',n=>n.toFixed(1)+' fps'),
    stat('描画呼び出し / フレーム','calls',n=>fmt(n)+' 回'),
    stat('三角形 / フレーム','triangles',n=>fmt(n)+' 枚')
  ])
}
el('single').onclick=()=>{combined=false;if(data)renderTokens()}
el('combined').onclick=()=>{combined=true;if(data)renderTokens()}
window.addEventListener('hashchange',renderReport)
renderReport()
if(location.hash.endsWith('-metrics'))el('metrics').scrollIntoView()
Promise.all(['usage','benchmark'].map(async key=>{
  const response=await fetch('./metrics/'+key+'.json')
  if(!response.ok)throw new Error(key)
  return response.json()
})).then(([usage,benchmark])=>{data={usage,benchmark};renderReport()}).catch(()=>{
  el('tokens').textContent=el('perf').textContent='データを読み込めませんでした。再読み込みしてください。'
})
