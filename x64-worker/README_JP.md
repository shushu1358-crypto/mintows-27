# mintows x64 Desktop Worker v0.2

x86_64 Linux専用ホスト上で動かす、単一ユーザー向けWine 64-bitデスクトップ実行ワーカーです。Xvfb + x11vnc + noVNCを含み、ブラウザ画面転送の基盤を含めています。

## 重要
- Render Free/通常のWeb Serviceにはデプロイしないでください。x86_64専用VM/サーバーが必要です。
- これはWindowsそのものではなくWine互換レイヤーです。全Windows EXEの動作は保証しません。
- コンテナはVMの代替ではありません。ホストは専用の使い捨てVMとし、信頼できないEXEの後はVMスナップショットを破棄/復元してください。
- 現状noVNCはデスクトップ基盤までです。Gateway経由の認証付きWebSocketプロキシは未統合。6080をインターネットへ直接公開しないでください。
- 既定で実行無効です。Gateway認証・WebSocket認証・VM復元運用を実装して検証するまでは `MINTOWS_X64_EXECUTION_ENABLED=false` のまま。
- 一度に1セッションのみ。マルチユーザー用ではありません。

## 導入
1. Ubuntu 24.04 x86_64またはDebian 12 x86_64の専用VMを用意（目安4 vCPU / 8GB RAM）。
2. Docker Engine + Compose pluginを導入。
3. このフォルダで `.env.example` を `.env` にコピーし、長いランダムtokenを設定。
4. `docker compose build && docker compose up -d`
5. `docker compose logs -f` で起動確認。`curl http://127.0.0.1:10000/api/health`。
6. GatewayとWorker間のプライベートネットワーク/VPNを設定し、Gateway側にWorker URLと同じtokenを設定する。

## API
- `GET /api/health`
- `GET /api/status` (Bearer token)
- `POST /api/sessions` multipart field `file`
- `POST /api/sessions/:id/start`
- `GET /api/sessions/:id`
- `POST /api/sessions/:id/stop`
- `DELETE /api/sessions/:id`

## 残作業
GatewayのHTTP/WebSocketプロキシ、noVNCへの短命チケット認証、VMスナップショットの自動復元、実機テストが必要です。今の段階でインターネットに公開したり、実行フラグをtrueにしないでください。
