# LOOP 20 — Video export

> LOOPS cycle: **L**ocate · **O**utline · **O**perate · **P**rove · **S**eal

## Locate

**Goal.** One tap turns a tune into a portrait video for WhatsApp Status, Reels and Shorts.

**Acceptance.** A decodable 720×1280 video with the tune's soundtrack; the circuit animates in
sync; saved through the platform layer; gate + e2e green.

## Outline

`MediaRecorder` over a canvas stream + the deterministic offline render as audio (ADR-0008).

## Operate

- `web/video/recordVideo.ts`: format negotiation (MP4 → WebM), portrait frame renderer
  (gift-aware headline, lit nodes, playhead, sounding glyph), audio-clock-driven recording.
- `offlineRender.renderScoreBuffer` shared by WAV/MP3/video; `ExportPanel` "🎬 Save video" with
  live progress; `mp4`/`webm` export formats; Tauri dialog filter labelled by type.

## Prove

- **E2E** `video.spec`: records "Ram", saves `ram.mp4` via the platform layer, checks the
  `ftyp`/EBML signature and that the browser decodes it at 720×1280.
- **Independent:** ffprobe — H.264 720×1280 + AAC 48 kHz stereo, 6.04 s; volumedetect mean
  −8.4 dB; extracted frames show the nodes lighting in order with the sounding letter.

## Seal

- **Shipped:** shareable videos. Tagged `loop-20-done`. Decision: ADR-0008.
