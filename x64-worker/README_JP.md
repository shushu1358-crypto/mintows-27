# mintows x64 Worker (prototype)

これは64bit PEの検査・セッション管理・Wine起動のプロトタイプです。
**安全なVM分離、画面転送、Windows互換性は完成していません。**

## 重要な安全条件
- `MINTOWS_X64_EXECUTION_ENABLED=false` のままデプロイ・接続テストしてください。
- Wineはセキュリティ境界ではありません。任意のEXEを動かす前に、専用VM/専用ホストでネットワーク隔離、CPU/RAM/PID制限、使い捨てディスク、seccomp/AppArmor等を設定してください。
- Render FreeはWine GUI実行に不適切です。render.yamlはStarterを指定していますが、それだけで十分な隔離を保証しません。
- この試作は画面転送を実装していません。start応答の `display` は `not_configured` です。
- Windowsアプリ全般の互換性を保証しません。Wineで動かないアプリもあります。

## API
- `GET /api/health` 公開ヘルスチェック
- `GET /api/status` Bearer token必須
- `POST /api/sessions` multipart `file`、x64 PEのみ受け付け
- `POST /api/sessions/:id/start` 実行フラグがtrueの場合のみWine起動
- `GET /api/sessions/:id` 状態取得
- `POST /api/sessions/:id/stop` 強制停止

## 必要な環境変数
- `MINTOWS_X64_WORKER_TOKEN` 長いランダムな秘密値
- `MINTOWS_X64_EXECUTION_ENABLED` 初期値 false
- `MAX_UPLOAD_BYTES` 最大50MiB
- `EXECUTION_TIMEOUT_MS` 最大5分

## Gateway接続
Gateway側に `MINTOWS_X64_WORKER_URL` と同じBearer tokenを設定する設計です。
ただし現行GatewayからWorkerへのプロキシ実装・画面転送は別途必要です。
