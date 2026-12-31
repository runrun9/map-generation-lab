# 実験02　夜間の大型物流倉庫

[比較ページ](https://runrun9.github.io/map-generation-lab/#02) ・ [共通プロンプト](../../experiments/02/) ・ [Unityで飛行](https://runrun9.github.io/map-generation-lab/02/unity/) ・ [Three.jsで飛行](https://runrun9.github.io/map-generation-lab/02/threejs/)

同じ課題を別々のセッションで制作し、それぞれ自分の初稿の3視点だけを見て1回ずつ見直した。倉庫の大きさ、6つのリングの位置、カメラ、飛行計器は共通。造形、材質、照明、衝突判定、飛行処理はそれぞれ独立に実装した。

## 比較画像

初稿は1280×720、公開用は3840×2160。飛行計器を隠して撮影した。画質は同じ段階の画像同士で比較できる。

| 視点 | Unity 初稿 | Unity 見直し後 | Three.js 初稿 | Three.js 見直し後 |
|---|---|---|---|---|
| スタート | [画像](first/unity-1.jpg) | [画像](../../site/02/unity-1.jpg) | [画像](first/threejs-1.jpg) | [画像](../../site/02/threejs-1.jpg) |
| 高所 | [画像](first/unity-2.jpg) | [画像](../../site/02/unity-2.jpg) | [画像](first/threejs-2.jpg) | [画像](../../site/02/threejs-2.jpg) |
| 奥側 | [画像](first/unity-3.jpg) | [画像](../../site/02/unity-3.jpg) | [画像](first/threejs-3.jpg) | [画像](../../site/02/threejs-3.jpg) |

## 飛行テスト

- [起動と操作テスト](../../threejs/check-02.mjs) では、各実装の経路検査、視点移動、リング通過、上昇と下降、床との接触、加速、視点操作、リセットと一時停止を確認する。
- [コーステスト](../../threejs/race-02.mjs) は、位置と通過数をもとにChromeへキー入力を送る。シミュレーションの座標を直接変更せずに6つのリング通過、計測終了、再挑戦を確認する。小さな画面で行う機能テストのため、タイムはエンジンの処理性能を示さない。
- 直径40cmの機体と主要障害物に簡略化した当たり判定を使用。細い装飾の形状まで完全には一致しない。リングは通過判定専用。

## 見直し内容

- [Unityの初稿](https://github.com/runrun9/map-generation-lab/tree/232951d/unity/Assets) では、通路標識、フォークリフトの向き、棚端の照明と段ボールの印字を見直した。ブラウザのマウスロック解除を直接検出してタイマーも停止するようにした。
- [Three.jsの初稿](https://github.com/runrun9/map-generation-lab/tree/fd7b487/threejs/src/warehouse.ts) では、接地影、床の反射、標識の見切れや照明の白飛び、フォークリフトの車輪の当たり判定を見直した。
- 両版で6つのリングを順番に通り、接触なしで完走できることを確認した。飛行タイムは実装間の優劣の判定には使用していない。

[実測値とトークン使用量の比較](https://runrun9.github.io/map-generation-lab/#02-metrics)

## 手動採点用の空欄

| 評価項目 | 配点 | Unity | Three.js |
|---|---:|---|---|
| 指示への忠実度 | 15 | | |
| 空間構成・立体感 | 15 | | |
| 障害物の多様性 | 15 | | |
| オブジェクトの造形 | 10 | | |
| 質感・ライティング | 10 | | |
| 飛行ルートの面白さ | 15 | | |
| 衝突判定の正確さ | 10 | | |
| 描画パフォーマンス | 10 | | |
| 合計 | 100 | | |
