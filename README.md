# ReelVidra Render

Motor de render determinista para videos de producto para TikTok, Facebook y YouTube. Derivado de `explainer-video` (MIT, Copyright (c) 2026 Crazy Mei; ver `LICENSE`).

Genera videos 9:16, 4:5, 1:1 y 16:9 cuadro por cuadro con Canvas 2D, voz Edge TTS (es-MX por defecto), subtítulos por palabra y mezcla a −14 LUFS. Cada red tiene su caja segura. Sin GPU y sin APIs de pago.

## Estado

Fases 0 a 3 completadas: fork limpio, CLI mínimo, formatos verticales con zona segura, voz es-MX, QA de video y biblioteca de 15 componentes. Fase 4: pipeline de producto y workflow de Actions implementados; falta la prueba real en Actions de 15 s y 30 s (4.11).

## Comandos

```bash
node core/cli.mjs render <archivo.html> --out out/video.mp4 --aspect 9:16 --platform tiktok --fps 30
node core/cli.mjs qa <archivo.html> --aspect both --platform tiktok
node core/cli.mjs preview .
node core/product/build-product.mjs --job core/product/examples/job.example.json --out-dir work/vid_demo_producto --out out
node core/product/compose.mjs --job core/product/examples/job.example.json --photo core/product/examples/producto.png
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
- `core/components/`: 15 componentes estándar con esquema y preview.
- `core/product/`: contrato de job, assets, compositor, player, pipeline y callback.
- `.github/workflows/render.yml`: render en Actions con matrix, Drive y callback.

## Licencia

MIT. Ver `LICENSE`. Créditos de terceros en `core/lib/THIRD-PARTY.md`.
