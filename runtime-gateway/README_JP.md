# mintows 27 Hybrid Runtime Gateway (prototype)

## この段階でできること
- Render無料Docker Web Service向けのAPIゲートウェイ
- Bearer token認証付きのPEヘッダー検査
- Windows EXEのx86 / x64 / ARM64判定
- ヘルスチェックとランタイム状態API

## まだできないこと
- EXEの実行
- 画面・音声ストリーミング
- セッション永続化
- 強いVM隔離

任意のEXEをWebサービスのプロセス権限で直接実行する機能は入れていません。実行機能を追加するには、セッションごとの強い隔離、CPU/RAM/時間制限、ファイルシステム破棄、ネットワーク制限、画面転送が必要です。

## Renderへの配置
1. このZIPを展開してGitHubの新規Publicリポジトリへpush。
2. Renderで New → Web Service → 対象リポジトリを選択。
3. RuntimeはDocker、PlanはFree。
4. `render.yaml`の設定を確認してDeploy。
5. RenderのEnvironmentで `MINTOWS_RUNTIME_TOKEN` が生成されていることを確認。
6. `https://<service>.onrender.com/api/health` を開いて確認。

Render Freeは512MB RAM / 0.1 CPU、15分間アクセスがないとスリープし、ローカルファイルは再起動・スリープ等で失われます。無料Postgresも30日で期限切れになるため、この試作では永続データを置きません。

## API
- `GET /api/health`
- `GET /api/runtime-info`
- `POST /api/inspect` (Authorization: Bearer <token>, Content-Type: application/octet-stream)
- `POST /api/launch` は意図的に501を返します（実行未対応）。
