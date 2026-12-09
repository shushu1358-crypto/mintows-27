# mintows Hybrid Runtime v0.6

今回追加した `x64-worker/` は64bit PEを検査し、認証済みセッションとして一時保存するWorkerプロトタイプです。
Wine 64-bit起動処理は実装しましたが、デフォルトで無効です。

**まだmintowsから64bitアプリを利用できる完成版ではありません。**
Gatewayプロキシ統合、専用VM隔離、画面転送（noVNC/WebRTC）、実機検証が残っています。
まずは `GET /api/health` と認証付き `GET /api/status` までを確認してください。
