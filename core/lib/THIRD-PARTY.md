# Licencias de terceros — `core/lib`

Esta carpeta contiene la biblioteca de animaciones estándar (Canvas 2D) del motor. Las librerías se copiaron en la Fase 3 con sus avisos de copyright.

## html-to-video (librerías de animación)

- Repo: https://github.com/wx4766/html-to-video
- Licencia: MIT
- Copyright (c) 2026 wx4766
- Archivos copiados: `motion.js`, `camera.js`, `shapes.js`, `figures.js`, `light.js`, `space.js`, `lens.js`, `brush.js`, `solid.js`, `atmos.js`, `scenes.js`, `styles.js`, y el adaptador `adapters/explainer.js`.

```text
MIT License

Copyright (c) 2026 wx4766

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### Créditos de ideas del upstream (`THIRD-PARTY.md` de html-to-video)

- **cinecode** (https://github.com/sarpstar/cinecode), MIT, Copyright (c) 2026 Sarp Yıldız. Ideas: movimientos de cámara con nombre, curva de inercia, umbrales de QC, loudness lineal en dos pasadas y reglas de escritura. Reescrito para Canvas 2D.
- **lemo-opuscar** (https://github.com/lemomo-ai/lemo-opuscar), MIT, LemoLab. Solo el esqueleto de recetas de estilo; no se copia texto de recetas.

## Motor base

- **explainer-video** — MIT, Copyright (c) 2026 Crazy Mei (@CrazyKaomei / github.com/kaomei). Ver `LICENSE` en la raíz del repo.

## Dependencias de ejecución

- **playwright-core** — Apache-2.0 (Chromium headless para captura cuadro por cuadro).
- **FFmpeg** — binario del sistema en GitHub Actions. El build con libx264 suele ser GPL; el SaaS solo lo ejecuta, no distribuye el binario.

## Motor 3D opcional (ManimGX)

- **ManimGX** — MIT (código propio), repo https://github.com/academa-labs/manimgx. Motor en Rust sobre wgpu. Los wheels nativos incluyen x264 y son GPL-3.0-or-later. Se instala solo en GitHub Actions; no se commitean binarios ni wheels. Uso sujeto a revisión legal (OQ-MGX-1).
