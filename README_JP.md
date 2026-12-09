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

## v0.3 ローカルメモリ優先アドバイザー
- EXEランナー起動時に `navigator.deviceMemory` の概算値を確認します。
- Chromium系ブラウザで利用可能な場合、`performance.memory` のJavaScriptヒープ統計も表示します。
- 推定端末メモリが2GB以下の場合は、起動前に注意を表示します。
- これは物理RAMの空き容量を取得したり、WASMの最大メモリを自動拡張したりする機能ではありません。ブラウザが公開する範囲の情報表示と注意喚起です。
- PC本体のRAMはブラウザ/WASMを通じて利用されますが、実際の上限はブラウザ、WASMビルド、OS、他アプリの使用量に依存します。
