# Map Generation Lab

[ブラウザで比較する](https://runrun9.github.io/map-generation-lab/)

Unity 6000.6.0f1 と TypeScript + Three.js で、同じ指示から生成した空間を比較する。PC版Chromeを想定。動作確認用の部屋は手順と操作を検証するため、同じ寸法と配置にしている。比較実験には含めない。

実験01と動作確認用の部屋では、画面をクリックし、WASDで移動、マウスで視点操作。Rで初期位置、Escでマウスを解放。目線1.6 m、移動3 m/s、縦画角65°、実験01の公開比較画像は3840×2160、動作確認用と初稿は1280×720。Unityの+ZをThree.jsの−Zに対応させる。色や照明の計算方法はエンジンごとに異なる。

## 比較表と測定条件

[実験01の評価表](https://runrun9.github.io/map-generation-lab/#01-metrics) ・ [実験02の評価表](https://runrun9.github.io/map-generation-lab/#02-metrics)

トークン使用量、指定寸法の再現、移動テスト、起動時間、描画速度の5項目を比較する。生成の記録は [usage.json](site/metrics/usage.json) に集計値のみを保存した。各担当セッションの初稿から見直し終了までの入力と出力を合算し、各回の使用量の和と照合済み。cached は input に含まれる。親が担当したビルド・検証・公開や後日の調整は集計外。

[実行時の測定値](site/metrics/benchmark.json) はリポジトリ直下から node threejs/benchmark.mjs で更新できる。既定ではローカルのChromeをソフトウェア描画で使用。初期視点での再描画の比較で、実機GPUでのプレイ時の速度は別途測定が必要。

## 実験02　夜間の大型物流倉庫

[比較ページ](https://runrun9.github.io/map-generation-lab/#02) ・ [Unity版](https://runrun9.github.io/map-generation-lab/02/unity/) ・ [Three.js版](https://runrun9.github.io/map-generation-lab/02/threejs/) ・ [共通プロンプト](experiments/02/) ・ [制作記録](results/02/)

PCのブラウザで倉庫を開き、画面をクリック。水色のリングを順番に6つ通過する。WASDで水平移動、マウスで視点操作、Spaceで上昇、Ctrlで下降、Eで加速。最初の移動で計測開始、Escで一時停止、再クリックで再開。1またはRでリセット。2と3は下見用。方向と高低差の案内、右上のコース図は両エンジン共通。

### 実験02の再ビルド

実験01と同じ開発環境で、Unity Editorを閉じてリポジトリ直下から実行する。公開するファイルは site/02 に出力される。

```powershell
npm.cmd --prefix threejs ci
./build-02.ps1
node threejs/check-02.mjs
```

片方だけ作る場合は ./build-02.ps1 unity または ./build-02.ps1 threejs を使用。Unityは [Warehouse.cs](unity/Assets/Warehouse.cs) と [Warehouse.shader](unity/Assets/Warehouse.shader) から実行時生成する。Editorでの確認は Assets/Warehouse02.unity を再生する。Three.js側は [warehouse.ts](threejs/src/warehouse.ts) を使用。飛行計器はブラウザ用の [flight.js](site/02/flight.js) で両方に表示する。計器を変更した場合はThree.jsを再ビルドする。

check-02.mjs はChromeで各3視点を撮影してsite/02に保存し、操作とコースを検証する。公開版でも次のコマンドで画像を上書きせずに確認できる。

```powershell
node threejs/check-02.mjs both https://runrun9.github.io/map-generation-lab/
```

## 実験01　日本の一人暮らし用1Kマンション

[Unity版](https://runrun9.github.io/map-generation-lab/01/unity/) ・ [Three.js版](https://runrun9.github.io/map-generation-lab/01/threejs/) ・ [共通プロンプト](experiments/01/) ・ [制作記録と画像](results/01/)

クリックで視点を操作。1 は洋室入口、2 は玄関、3 は窓際。R は洋室入口へ戻る。Esc でポインターを解放すると、比較ページへのリンクと別エンジンへの切り替えが表示される。

### 実験01の再ビルド

Unity Editor を閉じ、リポジトリ直下で実行する。開発環境は下記と同じ。ビルド済みの site を見るだけなら不要。

```powershell
npm.cmd --prefix threejs ci
./build-01.ps1
node threejs/check-01.mjs
```

片方のみを更新する場合は ./build-01.ps1 unity または ./build-01.ps1 threejs を使用する。Unity 側は [Apartment.cs](unity/Assets/Apartment.cs) と [Apartment.shader](unity/Assets/Apartment.shader) から実行時に生成する。Editor では Assets/Apartment01.unity を再生する。Three.js 側は [apartment.ts](threejs/src/apartment.ts) を使用し、開発サーバーの /01/ から確認できる。

check-01.mjs はChromeで3視点と操作を検証し、site/01 の比較画像を更新する。公開版は次のコマンドで画像を上書きせずに検証できる。

```powershell
node threejs/check-01.mjs both https://runrun9.github.io/map-generation-lab/
```

## 別のPCで確認

上の公開リンクを開く。クローン済みならリポジトリ直下で次を実行し、http://127.0.0.1:8080/ を開く。WebGL 2が必要。HTMLの直接起動は不可。

```sh
python -m http.server 8080 --bind 127.0.0.1 --directory site
```

## 動作確認用の部屋の開発と公開

Windows、Node.js 24、Chrome、Unity 6000.6.0f1とWeb Build Supportを使用。Unityのインストール先が異なる場合は build-unity.ps1 の先頭を変更する。Unity Editorを閉じ、リポジトリ直下で実行する。

```powershell
npm.cmd --prefix threejs ci
npm.cmd --prefix threejs run build
./build-unity.ps1
node threejs/check.mjs
```

Three.js単体は npm.cmd --prefix threejs run dev で編集できる。Unityは unity をHubで開き、Assets/Calibration.unity を再生する。ビルド時にこのシーンを再生成するため、変更は Assets/Lab.cs に記述する。check.mjs はローカルの両ビルドをChromeで検証し、site 直下の見本画像を更新する。公開URLを末尾の / 付きで引数にすると画像を更新せず公開版を検証する。

ビルド済みの site とソースを一緒にコミットする。main への site の変更をGitHub ActionsでPagesに公開する。Unityのクラウドビルドやライセンス登録は不要。

## 実験手順

1. experiments/01〜03 の各指示書でお題、寸法、必須物、撮影位置と向き、修正予算を先に固定する。外部3Dアセットは禁止。
2. 同一モデルでエンジン別の新規セッションを使用する。他方の実装、配置データや出力画像は渡さない。先に作る側は実験ごとに交替する。
3. 初稿を保存し、同じ回数の修正後に再撮影する。初稿と修正版を分け、results の該当番号に記録する。
4. 指示忠実度20、間取り15、造形15、寸法15、質感と照明15、生活感10、修正対応10の100点。初稿は修正対応を除く90点。テーマに応じた変更は生成前に両方に適用する。生成時間とビルド待ち時間は分けて記録する。
