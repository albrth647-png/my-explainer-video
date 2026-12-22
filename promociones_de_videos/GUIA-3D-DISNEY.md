# Guía: Video promocional 3D estilo toon (GitHub Actions, CPU only)

## 1. Conclusión de la investigación

Se buscaron modelos de IA de video adaptados para CPU (Wan 2.1, HunyuanVideo, CogVideoX, Mochi, AniSora, etc.) y **ninguno corre bien en GitHub Actions**. Los tiempos son inviables (minutos a horas por segundos de video) y los modelos rápidos necesitan GPU/NPU/Apple Silicon.

**La mejor forma de hacer videos 3D con look toon en GitHub Actions (CPU only) es Blender con shaders toon/cel-shaded renderizado en Cycles CPU.** Cycles da control total sobre iluminación y materiales. Se puede usar toon shading (outlines, colores planos, rim light) sin necesidad de ray tracing fotorealista, lo que reduce el tiempo de render.

Nota: EEVEE puede correr en Linux headless con render software (Mesa/Vulkan), pero la compatibilidad varía por versión. Cycles CPU es más predecible y da el mismo look toon con shaders adecuados.

## 2. Estilo visual: 3D toon (no Pixar fotorealista)

El usuario quiere **3D con look cartoon**: geometría 3D real, pero con outlines gruesos, colores planos, rim light y cel-shading. NO fotorealismo (no subsurface scattering, no PBR pesado). Esto reduce el tiempo de render significativamente.

| Elemento | Estilo toon |
|----------|-------------|
| Outlines | Gruesos, azul-morado oscuro (#1e1b4b) |
| Colores | Planos con 2-3 tonos (base, sombra, highlight) |
| Rim light | Borde luminoso en un lado |
| Iluminación | Cel-shaded: luz direccional con sombras duras |
| Ojos | Grandes, con reflejo (catchlight) |
| Proporciones | Cabeza grande (1/3 del cuerpo), estilo cartoon |

## 3. Personaje Píxel en 3D

### Base mesh
- **NO usar MakeHuman** (humano realista requiere mucha limpieza para estilizar).
- Partir de un base mesh toon simple (cabeza esférica grande, cuerpo cilíndrico, brazos/piernas simples).
- Modelar en Blender desde primitivos: más control, menos limpieza.

### Ropa (estilo cartoon)
- Sudadera teal (#14b8a6) con capucha y cordones naranjas
- Material toon: color plano + sombra + highlight, sin PBR pesado
- Cordones: física de cuerda simple

### Expresiones (shape keys)
- Neutro, sonrisa, sorpresa/duda, serio, boca abierta (A/E/I/O), ojos entrecerrados

### Animación
- Walk cycle, idle, gestos (wave, point)
- Sin lip-sync (narrador externo con Edge TTS)

## 4. Escena: calle con profundidad 3D

### Capas (de atrás a adelante)
1. Cielo: gradiente + sol + nubes
2. Edificios lejanos: 3 capas de parallax, materiales toon
3. Edificios cercanos: ventanas iluminadas
4. Calle: suelo con material toon, líneas de calle
5. Farolas: con glow de luz
6. Personaje Píxel: caminando, con sombra de contacto
7. PIP: se compone en post (no en render Cycles)

### Iluminación (cel-shaded)
- Sol principal: warm, direccional, sombras duras
- Sin HDRI pesado (usar sky gradient simple)
- AO: suave, para contacto entre objetos

## 5. Pipeline de render en GitHub Actions

### Separación de elementos
- **Render Cycles (3D)**: personaje + calle + edificios + farolas (sin texto, sin PIP, sin captions)
- **Post (FFmpeg/compositor)**: texto, PIP (video de 30s), captions, audio, transiciones

Esto permite cambiar texto/PIP sin re-renderizar los 900 frames.

### Chunks sin colisión de archivos
Cada chunk guarda frames en su propia carpeta:

```
renders/
├── chunk_00/0001.png ... 0045.png
├── chunk_01/0046.png ... 0090.png
...
├── chunk_19/0856.png ... 0900.png
```

El stitch arma una lista explícita de frames o concatena por bloque antes del encode final.

### Smoke test primero
Antes de lanzar 20 runners de 45-60 min:
1. Renderizar 10-15 frames a 1080×1920 con Cycles
2. Medir tiempo real por frame
3. Ajustar max_bounces, samples, denoise
4. Solo entonces lanzar el render completo

### Fail hard
Si falta un .blend, textura o asset, el job debe fallar con exit 1. No generar video con huecos.

## 6. Workflow de GitHub Actions (corregido)

```yaml
name: Render Promo Pixel 3D
on:
  workflow_dispatch:
    inputs:
      profile:
        description: "Perfil de calidad"
        default: "quality"
        type: choice
        options: [quality, fast]

jobs:
  render-chunk:
    runs-on: ubuntu-latest
    strategy:
      matrix:
        chunk: [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19]
    timeout-minutes: 60
    steps:
      - uses: actions/checkout@v4
      - name: Install Blender
        run: |
          wget -q https://download.blender.org/release/Blender4.2/blender-4.2.0-linux-x64.tar.xz
          tar -xf blender-4.2.0-linux-x64.tar.xz
          sudo mv blender-4.2.0-linux-x64 /opt/blender
          sudo ln -s /opt/blender/blender /usr/local/bin/blender
      - name: Render chunk
        run: |
          START=$(( ${{ matrix.chunk }} * 45 + 1 ))
          END=$(( ${{ matrix.chunk }} * 45 + 45 ))
          mkdir -p "renders/chunk_${{ matrix.chunk }}"
          blender -b promo_pixel.blend \
            -s $START -e $END -a \
            -- --cycles-device CPU \
            -o "renders/chunk_${{ matrix.chunk }}/#.png"
      - name: Upload frames
        uses: actions/upload-artifact@v4
        with:
          name: frames-chunk-${{ matrix.chunk }}
          path: renders/chunk_${{ matrix.chunk }}/

  stitch:
    needs: render-chunk
    runs-on: ubuntu-latest
    timeout-minutes: 30
    steps:
      - name: Download all frames
        uses: actions/download-artifact@v4
        with:
          path: renders/
          pattern: frames-chunk-*
          merge-multiple: true
      - name: Assemble frame list
        run: |
          mkdir -p out
          # Concatenar frames de cada chunk en orden
          for i in $(seq -w 0 19); do
            cat "renders/chunk_${i}"/*.png > /dev/null 2>&1
          done
          # Usar concat demuxer de FFmpeg
          for i in $(seq -w 0 19); do
            for f in "renders/chunk_${i}"/*.png; do
              echo "file '$f'" >> frames.txt
            done
          done
      - name: Install ffmpeg
        run: sudo apt-get install -y ffmpeg
      - name: Stitch + audio
        run: |
          ffmpeg -f concat -safe 0 -i frames.txt \
            -i work/mix.wav \
            -c:v libx264 -preset slow -crf 18 \
            -c:a aac -b:a 192k \
            -shortest out/promo-pixel-3d.mp4
      - name: Upload final video
        uses: actions/upload-artifact@v4
        with:
          name: promo-pixel-3d
          path: out/promo-pixel-3d.mp4
```

## 7. Audio (sin cambios)

- Narración: Edge TTS es-MX-DaliaNeural (ya en uso)
- Música: tema lo-fi 30 s con ducking (ya en uso)
- SFX: pops a 0:08.5/10.5/12.5 y whoosh a 0:15.0 (ya en uso)
- Captions: minimal_whisper (ya en uso)
- Mezcla: loudnorm=I=-12:TP=-1.0:LRA=4

## 8. Límites de GitHub Actions (corregido)

- **Repos públicos**: minutos de Linux son gratuitos, pero hay límites de concurrencia (20 jobs paralelos) y almacenamiento de artifacts (retención 90 días por defecto).
- **20 chunks de PNG 1080×1920** pesan bastante (~5-10 MB por chunk). Upload + download suman tiempo y transferencia.
- **No asumir "ilimitado"**: verificar cuotas vigentes en la documentación de GitHub.
- **Artifacts expiran**: descargar el video final antes de que expiren (7-14 días).

## 9. QC y validación

### Checklist
- [ ] Un MP4 1080×1920, 30 fps, H.264/AAC
- [ ] Narración sincronizada, sin silencio muerto > 1 s
- [ ] Outlines visibles, colores toon, rim light
- [ ] Sin frames negros/congelados (blackdetect/freezedetect)
- [ ] Texto y PIP compuestos correctamente en post
- [ ] Todo commiteado; MP4 final adjunto a GitHub Release

## 10. Estimaciones de tiempo y costo

| Métrica | Valor |
|---------|-------|
| Frames totales | 900 (30 s × 30 fps) |
| Runners paralelos | 20 |
| Frames por runner | 45 |
| Tiempo por frame (toon, bajo samples) | ~15-30 s (estimado, medir con smoke test) |
| Tiempo por runner | ~15-25 min |
| Tiempo wall total | ~20-30 min |
| Costo | $0 (GitHub Actions público, verificar cuotas) |

Nota: el tiempo por frame es estimado. El smoke test dará el número real.

## 11. Alternativas consideradas

| Opción | Calidad | Velocidad | 3D real | Look |
|--------|---------|-----------|---------|------|
| Blender Cycles (toon shaders) | ★★★★☆ | Medio (~25 min) | Sí | Toon ✓ |
| Blender EEVEE (headless Mesa) | ★★★☆☆ | Rápido (~5 min) | Sí | Toon ✓ |
| Remotion + Three.js | ★★★☆☆ | Rápido (~5 min) | Sí (WebGL) | Toon ✓ |
| vsim (TS puro) | ★★☆☆☆ | Rápido | Sí (sin GPU) | Básico |
| Canvas 2D (actual) | ★☆☆☆☆ | Instantáneo | No (simulado) | 2D |

## 12. Próximos pasos

1. **Smoke test**: Renderizar 10-15 frames en Blender Cycles con toon shaders. Medir tiempo.
2. **Modelar**: Crear Píxel desde primitivos en Blender (cabeza grande, cuerpo simple, ropa toon).
3. **Escena**: Construir la calle con profundidad 3D.
4. **Workflow**: Crear `.github/workflows/render-promo-3d.yml` con chunks aislados.
5. **Post**: Componer texto, PIP y audio con FFmpeg.
6. **QC**: Verificar el video renderizado.
7. **Entrega**: Subir a Google Drive.

## 13. Lo que NO se puede hacer

- **No hay modelos de IA de video que corran en GitHub Actions CPU** (Wan, Hunyuan, Mochi, CogVideoX, etc. necesitan GPU)
- **No hay 3D real en nakkash** (el motor Rust es 2D/2.5D con composiciones)
- **No hay Three.js ni physical-world.js en el repo** (el 3D actual es simulado con parallax)
- **EEVEE en headless** funciona con Mesa pero la compatibilidad varía por versión de Blender

## 14. Referencias

- Blender 4.2 (LTS): https://www.blender.org/download/lts/
- Poly Haven (CC0 assets, opcional para toon): https://polyhaven.com
- FFmpeg concat demuxer: https://ffmpeg.org/ffmpeg-formats.html#concat
- GitHub Actions limits: https://docs.github.com/en/actions/learn-github-actions/usage-limits-billing-and-administration
