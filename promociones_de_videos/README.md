# Promoción de videos (estilo 2D toon sobre fondo 3D)

Proyecto de video promocional. Estilo: 2D toon sobre fondo 3D estilizado,
similar a los canales de historias animadas (TOI). Sin pixel art, sin cuadrículas,
sin bordes dentados. Anti-aliasing limpio.

## Datos base
- Producto: promoción de videos en estilo 2D toon / 3D.
- Público: mayores de 18.
- Mensaje central: "Este estilo de video vende y se viraliza."
- CTA: comentar.
- Duración: 30 s (ampliable a 60 s).

## Estilo visual
- Personaje 2D: proporciones humanas realistas, contorno grueso azul-morado oscuro.
- Sudadera azul/teal con capucha y cordones, manos expresivas.
- Fondo 3D cel-shaded: calle con acera, fachadas, farolas, autos lejanos, luz de tarde.
- Plano medio/americano, profundidad de campo ligera, movimiento sutil de cámara.
- Sin IA de imágenes: todo dibujado en código (Canvas 2D).

## Estructura de carpetas
- `guion/` — guion completo y tabla de escenas.
- `escenas/` — detalle por escena.
- `assets/` — referencias visuales (no binarios grandes).
- `audio/` — música y efectos.
- `renders/` — videos finales.
- `docs/` — notas, referencias, decisiones, personaje.

## Estado
- Plan completo (personaje, escenas, fondo, tipografía/PIP, audio).
- Implementación: `promo.html` (motor ReelVidra).

## Render
- Comando: `node core/build-film.mjs promociones_de_videos/promo.html --aspect 9:16 --platform tiktok --fps 30 --out out/promo-pixel.mp4`
- Ejecutar en GitHub Actions (no local).