# mintows 27 Hybrid Runtime Gateway 0.2.0

## 今回追加したもの
- Bearer token認証付きPEヘッダー検査（x86 / x64 / ARM64）
- 一時セッション予約API（ファイルのメタデータのみ）
- セッション状態確認・予約キャンセルAPI
- セッションの自動期限切れ（既定15分）
- サイズ上限と入力値検証

## 重要：実行機能はまだ無効
このGatewayはEXEを実行しません。`/api/sessions` はファイル名・サイズ・SHA-256等のメタデータを一時登録するだけで、EXE本体は受け取りません。`/api/launch` は引き続きHTTP 501を返します。

任意のEXEを安全に実行するには、Gatewayとは別に、セッションごとの使い捨てVM（推奨）または強い隔離ランタイム、CPU/RAM/プロセス数/実行時間制限、読み取り専用ベースイメージ、ネットワーク遮断、出力検査、画面転送、ワーカー認証が必要です。通常のRender Web Serviceのプロセス内でEXEを直接起動する設計にはしません。

## Render設定
- Language: Docker
- Branch: `main`
- Root Directory: `runtime-gateway`
- Dockerfile Path: `Dockerfile`
- Compute: 動作確認中はFreeで可（実行ワーカー用途ではない）
- Environment: `MINTOWS_RUNTIME_TOKEN` を長いランダム値に設定

`MINTOWS_RUNTIME_TOKEN` はブラウザ側HTMLやGitHub Pagesへ絶対に埋め込まないでください。APIを呼ぶ場合は、認証トークンを安全に保持できる別のバックエンドが必要です。

## API
- `GET /api/health`
- `GET /api/runtime-info`
- `POST /api/inspect`（Bearer token、`application/octet-stream`）
- `POST /api/sessions`（Bearer token、JSONメタデータのみ）
- `GET /api/sessions/:id`（Bearer token）
- `DELETE /api/sessions/:id`（Bearer token）
- `POST /api/launch`（意図的に501。実行未対応）

### セッション予約例
```json
{
  "architecture": "x64",
  "fileName": "example.exe",
  "fileSize": 123456,
  "sha256": "64文字のSHA-256ハッシュ"
}
```

セッション情報はメモリ内のみで保持され、再起動・スリープ等で消えます。無料プランで永続データや実行環境を提供するものではありません。

## ローカルメモリ優先方針
EXE/WASMの通常実行はユーザー端末内を優先します。GatewayのFreeプランのRAMをローカル実行のメモリとして扱うことはできません。クラウド実行は隔離ワーカーを別途用意できるまで無効です。
