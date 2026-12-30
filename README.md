# Map Generation Lab

[ブラウザで比較する](https://runrun9.github.io/map-generation-lab/)

Unity 6000.6.0f1 と TypeScript + Three.js で、同じ指示から生成した空間を比較する。PC版Chromeを想定。動作確認用の部屋は手順と操作を検証するため、同じ寸法と配置にしている。比較実験には含めない。

画面をクリックし、WASDで移動、マウスで視点操作。Rで初期位置、Escでマウスを解放。目線1.6 m、移動3 m/s、縦画角65°、基準画像1280×720。Unityの+ZをThree.jsの−Zに対応させる。色や照明の計算方法はエンジンごとに異なる。

## 別のPCで確認

上の公開リンクを開く。クローン済みならリポジトリ直下で次を実行し、http://127.0.0.1:8080/ を開く。WebGL 2が必要。HTMLの直接起動は不可。

```sh
python -m http.server 8080 --bind 127.0.0.1 --directory site
```

## 開発と公開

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
