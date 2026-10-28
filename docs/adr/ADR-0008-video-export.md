# ADR-0008 — Video export via MediaRecorder

- **Status:** Accepted
- **Date:** 2026-10-29
- **Context LOOP:** 20

## Context

A link is how Swara spreads today, but WhatsApp Status, Instagram Reels and YouTube Shorts spread
_video_. Users had no way to post the tune with its moving circuit.

## Decision

- Record a **720×1280 portrait** clip in the browser with `MediaRecorder` over
  `canvas.captureStream(30)` plus an audio track. Prefer **MP4 (H.264/AAC)** where the browser can
  record it (Chrome 126+, Safari), else WebM (VP9/VP8 + Opus). Nothing is uploaded.
- The soundtrack is the **same offline render as the WAV export** (`renderScoreBuffer`, ADR-0002),
  played silently into a `MediaStreamAudioDestinationNode`, so the video sounds exactly like the
  saved audio. Frames are drawn against that audio clock with a timer (not rAF) so a briefly
  hidden tab keeps recording.
- Each frame: wordmark, gift title (or tagline), name, dedication, the circuit lighting node by
  node with a playhead, and the sounding glyph (Indic syllables show their source glyph).
- The button is shown only where recording is supported; saving reuses the platform layer (Web
  Share sheet on mobile, so the clip goes straight to WhatsApp; native save dialog on desktop).

## Consequences

- Recording is real-time (tune + 2 s tail). The container bytes come from the platform encoder
  and are **not** byte-deterministic; the audio content is. Tests assert the container signature,
  portrait dimensions and decodability rather than a hash.
- Verified independently with ffprobe: H.264 720×1280 + AAC 48 kHz stereo, duration matching the
  render.
- The Tauri save dialog now labels its filter by type (Video/Image/MIDI/Audio).
