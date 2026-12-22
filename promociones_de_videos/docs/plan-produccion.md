# Plan de producción — Promoción de videos (30 s)

## 1. Objetivo
- Video promocional de 30 s en estilo 2D toon sobre fondo 3D cel-shaded.
- Mensaje: "Este estilo de video vende y se viraliza."
- CTA: comentar "PIXEL".
- Público: mayores de 18. Formato: 9:16, 1080x1920, 30 fps.

## 2. Personaje — Píxel
- Edad: 18-20 años.
- Sudadera teal con capucha y cordones naranjas (rasgo clave).
- Pantalón oscuro, zapatillas simples.
- Contorno grueso azul-morado.
- Proporciones 1:5.5-1:6, anatomía verosímil.
- Rig de cejas elástico; párpados con cortes limpios.
- Cabello en 3-5 masas.
- Lip sync: boca al ritmo de la voz (visemas por fonema).
- Gestos: manos al ritmo de la voz, un gesto por frase clave.
- Follow-through: cordones 2-4 frames tarde a 30 fps; en idle van en bolsillos.
- Micro-respiro: parpadeo asimétrico + cambio de peso.

## 3. Fondo — Calle 3D cel-shaded
- Iluminación: sol lateral de tarde (izquierda), sombras azul/morado.
- Rim light cálido en bordes clave.
- 7 capas parallax (cielo, fachadas lejanas/cercanas, farolas, plano de pisada, Píxel, elementos delante).
- Profundidad de campo: fondo desenfocado, plano de pisada limpio, Píxel nítido.
- Primer plano: muy sutil, fuera de foco.
- Autos lejanos: velocidad lenta, opacidad baja.
- El fondo nunca roba foco a Píxel.

## 4. Escenas (30 s)
- 0-3 s: hook, Píxel camina, texto "¿Tu video se ve viejo?", voz hook.
- 3-8 s: "Este estilo se viraliza.", gesto abierto.
- 8-15 s: 3 iconos (atención, nostalgia, comentarios) con pop; voz beneficios.
- 15-22 s: PIP sobre la calle, texto "Hecho en 30 segundos.", whoosh.
- 22-27 s: CTA, Píxel frena y saluda, "Comenta PIXEL".
- 27-30 s: logo + CTA "Comenta PIXEL", idle urbano, fade-out.

## 5. Tipografía y PIP
- Títulos 64-72 px; subtítulos 40-48 px; cuerpo 32-36 px; CTA 48-60 px.
- Área segura: 80 px arriba/abajo, 60 px lados.
- PIP: 756 px ancho, alto ~425 px + margen; offset top 720 px.
- Borde 4 px rim light cálido; fondo oscuro 60-70% (75% con texto).
- CTA canonical: "Comenta PIXEL".

## 6. Audio
- Música: tema único 30 s lo-fi/synth pop; volumen base constante con ducking bajo voz; subida suave 22-27 s; fade-out 1 s.
- SFX: pop a 0:08.5, 0:10.5, 0:12.5; whoosh a 0:15.0.
- Voz: español (Edge TTS), frases cortas.
- Reglas: voz por encima; SFX no superan nivel de música del hook ni pisan consonantes.

## 7. Render
- Motor: ReelVidra (Canvas 2D + Chromium headless + Edge TTS).
- Render en GitHub Actions (workflow_dispatch).
- Sin IA de imágenes; todo dibujado en código.
- Salida: MP4 9:16, 30 fps.

## 8. QC
- Verificar resolución 1080x1920, 30 fps, duración 30 s.
- Verificar no hay frames negros ni congelados.
- Verificar audio: voz clara, música bajo voz, SFX en timestamps.
- Verificar texto dentro del área segura.
- Verificar lip sync y gestos alineados.

## 9. Estado
- Implementación: `promo.html` creado (personaje vectorial, fondo calle, 6 escenas).
- Pendiente: render en GitHub Actions y QC.
- Imagen de referencia de Píxel: pendiente (generador ocupado).