# mintows 27

**Brand spelling: `mintows` (lowercase m).**

This repository contains the mintows 27.1.3 web build and the optional hybrid-runtime gateway prototype.

## Repository layout

- `index.html` — GitHub Pages entrypoint (NoEXE build; lightweight).
- `releases/mintows_27.1.3_EXE.html` — EXE-enabled build with the existing embedded 32-bit runtime.
- `runtime-gateway/` — Render Docker service prototype for runtime connectivity and PE architecture inspection.

## GitHub Pages

1. Create a GitHub repository, for example `mintows`.
2. Upload/push the contents of this folder to the repository root.
3. In Settings → Pages, select Deploy from a branch, `main`, `/ (root)`.
4. The NoEXE web build will be available at `https://<username>.github.io/<repository>/`.

## Render hybrid gateway

1. In Render, create a Web Service from this same GitHub repository.
2. Set Root Directory to `runtime-gateway`.
3. Select Docker and Free plan.
4. Deploy. The service health endpoint is `/api/health`.
5. Set `MINTOWS_RUNTIME_TOKEN` as a secret environment variable if it was not auto-generated.

## Important limitations

- This is a source/deployment bundle; it has **not** been pushed to your GitHub account.
- The gateway is currently inspection-only: it can inspect PE headers and identify x86/x64/ARM64. `/api/launch` intentionally returns 501. It does not execute EXE files or stream a remote desktop yet.
- The free Render service may sleep when idle and has limited CPU/RAM. It is a prototype target, not a production Windows execution host.
- The EXE-enabled HTML is included as a release artifact. GitHub Pages serves the lightweight NoEXE build at the root by default.
- Do not commit API tokens, passwords, or private user data.

## Hybrid x64 ルーティング準備（v0.3）
- mintowsはPEヘッダーを確認し、x86のみ既存のローカルBoxedwineへ渡します。
- x64/ARM64は32bitランタイムへ誤投入しないよう停止し、クラウドワーカー未接続の案内を表示します。
- `GET /api/x64/status` でワーカー状態を確認できます。
- 現在は隔離ワーカー・実行・画面転送は未実装で、実行は無効のままです。詳細は `runtime-gateway/X64_WORKER_SPEC_JP.md` を参照してください。


## iframe埋め込み
Render Gatewayから配信するmintowsはiframe埋め込みを許可しています。既定では全オリジンを許可します。制限する場合は `MINTOWS_FRAME_ANCESTORS` を設定してください。詳細は `runtime-gateway/README_JP.md` を参照。
