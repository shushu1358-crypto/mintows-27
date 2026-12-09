# mintows Hybrid Runtime v0.7

x64 workerを単一ユーザー用のx86_64専用VM向けデスクトップ実行構成へ更新。
Wine 64-bit + Xvfb + x11vnc + noVNCを同梱し、API/デスクトップ配信の土台を追加しました。

**完成したWindows互換環境ではありません。** Wine互換性の限界、GatewayプロキシとWebSocket認証、VMスナップショット復元、実機検証が残ります。実行は既定で無効です。Render Freeへの配置は禁止。詳細は `x64-worker/README_JP.md` を参照。
