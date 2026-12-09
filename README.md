# Reel Editor

A browser-based editor for vertical short-form video (Instagram Reels, TikTok, Shorts).

- Import video/audio (stays on your device), three-track timeline: video, captions, audio
- Split, trim, reorder, delete, undo/redo
- Cut silences (adaptive to the clip's voice level, keeps a 0.25 s pause)
- Auto captions with Whisper (whisper-tiny, word timestamps, runs in the browser)
- Punch-in, reframe, slow push-in, Instagram safe-area overlay
- Export MP4 (H.264 in Chrome/Edge/Safari) at 9:16, 4:5, 1:1 or 16:9

## Run locally
First build the Whisper library file (not stored in this repo; needs Node.js):

    ./build-lib.sh

Serve the folder over HTTP (the Whisper model is loaded by fetch):

    python3 -m http.server 8000

then open http://localhost:8000.

## Layout
- `index.html` — the whole editor
- `lib/transformers.mjs` — transformers.js 4.3.2 bundled with esbuild; made by `build-lib.sh`, not committed (GitHub's secret scanner falsely flags a model name in it)
- `ort/` — ONNX Runtime Web wasm
- `models/onnx-community/whisper-tiny_timestamped/` — model; ONNX weights are stored as base64 text parts (`weights.json` lists them) because the artifact host does not serve `.onnx`
- `hyperframes-demo/` — a HyperFrames composition (HTML → MP4) with timed captions; render with `npx hyperframes render hyperframes-demo -o out.mp4`

## dm-bot/
Link-in-bio page with gated South Denver guide registrations (to Follow Up Boss + email) and Instagram/Facebook DM and comment auto-replies powered by Claude. See `dm-bot/SETUP.md`.
