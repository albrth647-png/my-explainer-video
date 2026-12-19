# Pipeline de producto — `core/product`

Flujo determinista para convertir un job JSON en un video 9:16 con voz es-MX, subtítulos, música, QA y callback al Worker.

## Archivos

| Archivo | Función |
|---|---|
| `job.schema.mjs` | Valida el contrato del job y rechaza claves desconocidas. |
| `prepare-assets.mjs` | Descarga fotos/logo permitidos o resuelve rutas del repo, y prepara recorte + sombra. |
| `templates/product-hero.js` | Construye la línea de escenas y duraciones a partir del job (plan clásico). |
| `templates/product-scenes.js` | Plan Camino A: 5 escenas (hero, zoom, lifestyle, detail, cta) sobre imágenes precompuestas. |
| `scene-composer.mjs` | Llama a `core/media/compose_scene.py` para componer el recorte real sobre el catálogo de fondos. |
| `compose.mjs` | Copia assets (fotos, logo, escenas) y genera `index.html`, `job.json` y `captions.json`. |
| `player.js` | Dibuja la escena activa en `ExplainerStage` y aplica subtítulos y transición. |
| `build-product.mjs` | Orquesta assets → voz → composición → mezcla → readcheck → render → QC. |
| `callback.mjs` | Envía `done` o `failed` al Worker con `Authorization: Bearer WORKER_TOKEN`. |

## Contrato del job

Ejemplo válido: `examples/job.example.json`.

Campos obligatorios:

- `video_id`: letras, números, `_` y `-` (máx. 80).
- `product.title`, `product.benefits` (1–3), `product.cta`.
- `photos`: 1–8 fotos; cada una con `path` relativo al repo o URL `https://` permitida. La primera es la principal (hero, zoom, lifestyle, cta); si hay una segunda foto recortada, se usa para la escena `detail`.
- `script`: texto de voz (máx. 2000 caracteres).
- `duration`: 15–60 s.

Campos opcionales: `template` (`product-hero`), `product.price`, `compareAt`, `hook`, `rating`, `reviews`, `brand`, `featureTitle`, `featureDetail`, `logo`, `palette`, `voice`, `lang`, `fps` (24/30/60), `size` (`[1080, 1920]`), `music`, `platform`, `aspect` (`9:16`), `events`, `captions`, `sceneStyle` (`classic` | `photo-scenes`) y `background` (`auto` o id del catálogo: `studio-neutral`, `studio-warm`, `studio-cool`, `studio-dark`, `kitchen`, `living`, `outdoor`).

Camino A (`sceneStyle: "photo-scenes"`): el cutout real del producto se compone sobre 7 fondos del catálogo (`core/media/backgrounds/manifest.json`) y se animan 5 escenas. Si el recorte falla (modo marco), cae al plan clásico sin romper el video.

## Comandos locales

```bash
node core/product/compose.mjs --job core/product/examples/job.example.json \
  --out-dir work/demo --photo core/product/examples/producto.png

node core/product/build-product.mjs --job core/product/examples/job.example.json \
  --out-dir work/vid_demo_producto --out out --result work/vid_demo_producto/result.json

node core/product/build-product.mjs --job core/product/examples/job.example-30s.json \
  --out-dir work/vid_demo_producto_30s --out out --result work/vid_demo_producto_30s/result.json

node core/product/callback.mjs --video-id vid_demo_producto --status done \
  --drive-link "https://drive.google.com/..."
```

`build-product.mjs` necesita Chromium/Playwright, FFmpeg, Python 3 con `numpy`, `scipy`, `Pillow`, `edge-tts` y, opcionalmente, `rembg` para recorte. Si `rembg` no está, la foto usa el modo marco.

## Workflow de GitHub Actions

`.github/workflows/render.yml`:

- Se dispara con `workflow_dispatch`.
- Acepta `jobs` (JSON de hasta 10 jobs), `job_file` (ruta dentro del repo) y `dry_run` (sin Drive ni Worker; publica artefacto de 1 dia).
- Usa matrix con `max-parallel: 20` (hasta 20 jobs por ejecución).
- Instala Node 22, Python 3.12, FFmpeg, rclone y Chromium.
- Ejecuta `build-product.mjs`, sube MP4 + poster + preview a Google Drive y llama al Worker.
- En fallo, envía callback `failed`.
- No sube artefactos pesados; la entrega va a Drive.

Secretos necesarios en GitHub:

- `RCLONE_CONFIG`: configuración de rclone en base64 (remoto `gdrive`).
- `WORKER_TOKEN`: token Bearer para el callback.
- Variable opcional `WORKER_URL` (por defecto `https://gat.relvidra.workers.dev`).

## Reglas fail closed

- Job inválido: no se renderiza.
- Falla descarga, recorte, TTS, voz más larga que el video, mezcla, readcheck, render o QC: el job falla.
- Si falla cualquier paso, se intenta callback `failed` y no se marca el video como listo.
- Los logs no imprimen secretos.
