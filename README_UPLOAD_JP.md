# mintows 27 v0.4 - GitHub upload bundle (under 25MB)

このZIPはGitHubのブラウザアップロード制限を避けるため、55MBのEXE内蔵版HTMLを含めず、NoEXE版をRenderのトップページとして配置しています。

## Render
- Language: Docker
- Branch: main
- Root Directory: runtime-gateway
- Dockerfile Path: Dockerfile
- Compute: Free

デプロイ後、`/` でmintows NoEXE版、`/api/health` でGatewayの状態、`/api/runtime-info` で対応情報を確認できます。

## 重要な制約
- この軽量版のトップページはNoEXE版です。55MBのBoxedwine/WASM内蔵ランタイムは含まれていません。
- GatewayはPE検査とセッション予約のみで、EXEを実行しません。
- 64bit EXEのクラウド実行と画面転送は未実装です。v0.3ではx64判定・誤実行防止・ワーカー状態APIまで追加しています。
- 既存のEXE内蔵版を保持したい場合は、元の`mintows_27.1.3_EXE.html`を別途保管してください。GitHubの通常のWebファイルアップロードでは25MB制限にかかるため、GitHub Releases等の大容量アセット配布を利用してください。
