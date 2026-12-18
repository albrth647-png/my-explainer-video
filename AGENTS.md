# ReelVidra Render — Agent Guide

Motor de render de video de producto para ReelVidra. Derivado de `explainer-video` (MIT, Copyright (c) 2026 Crazy Mei).

## Entry points

- `core/cli.mjs`: CLI mínimo (`render`, `qa`, `preview`).
- `core/build-film.mjs`: QA + voz + mezcla + render.
- `core/render/`: Chromium headless, servidor local, render y readcheck.
- `core/audio/`: Edge TTS, síntesis procedural y mezcla a −14 LUFS.
- `optional/`: 3D y estilos retirados del camino principal.

## Guardrails

1. **Determinismo:** cada cuadro es función pura de `t`. Nunca usar `Math.random()` ni `Date.now()`.
2. **Vertical primero:** 9:16 (1080×1920) con caja segura de TikTok.
3. **QA obligatorio:** `node core/cli.mjs qa <html> --aspect both`. Si falla, el video no se entrega.
4. **Gratis:** solo Edge TTS y recursos propios, MIT, Apache-2.0, CC0 u OFL. Sin APIs de pago ni IA de imagen.
5. **Licencias:** conservar `LICENSE` y `core/lib/THIRD-PARTY.md`.
