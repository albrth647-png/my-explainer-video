# ReelVidra Render

Motor de render determinista para videos verticales de producto (TikTok Shop). Derivado de `explainer-video` (MIT, Copyright (c) 2026 Crazy Mei; ver `LICENSE`).

Genera videos 9:16 (1080×1920) cuadro por cuadro con Canvas 2D, voz Edge TTS, subtítulos y mezcla a −14 LUFS. Sin GPU y sin APIs de pago.

## Estado

Fases 0 y 1 completadas: fork limpio (sin estilos, MCP, trailer ni 3D activo) y CLI mínimo. Pendiente: adaptación vertical/voz es-MX, biblioteca de componentes y pipeline de producto.

## Comandos

```bash
node core/cli.mjs render <archivo.html> --out out/video.mp4 --aspect 9:16 --fps 30
node core/cli.mjs qa <archivo.html> --aspect both
node core/cli.mjs preview .
node core/cli.mjs --help
```

## Estructura

- `core/cli.mjs`: CLI mínimo (`render`, `qa`, `preview`).
- `core/build-film.mjs`: pipeline completo (QA, voz, mezcla y render).
- `core/render/`: Chromium headless, servidor local, render y readcheck.
- `core/runtime/`: escena, movimiento, primitivas, cine y reproductor local.
- `core/audio/`: Edge TTS, síntesis procedural y mezcla.
- `optional/`: 3D y estilos retirados del camino principal.
- `core/lib/`: biblioteca de animaciones estándar y `THIRD-PARTY.md`.

## Licencia

MIT. Ver `LICENSE`. Créditos de terceros en `core/lib/THIRD-PARTY.md`.
