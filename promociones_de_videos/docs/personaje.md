# Personaje principal — "Píxel" (2D toon estilizado, anatomía verosímil, no fotorrealista)

## Silueta y anatomía (18-20 años)
- Proporciones estilizadas: cabeza más baja que el chibi/TOI (cerca de 1:5.5-1:6).
- Cuello, clavícula y ancho de hombros marcan la edad.
- Rig de cejas muy elástico; párpados con cortes limpios.
- Cabello en 3-5 masas grandes (flequillo, laterales, coronilla).

## Ropa
- Sudadera azul/teal con capucha y cordones naranjas (rasgo clave).
- Pantalón oscuro y zapatillas simples.
- Contorno grueso azul-morado oscuro.
- Follow-through: cordones largos, en idle van metidos en los bolsillos frontales.

## Material y luz
- Teal: base mate/satén suave.
- Costuras y rib: más rugosidad.
- Naranja en cordones: ancla visual para rastrear movimiento.
- Rim light cálido solo en bordes clave (hombro, capucha, pómulo).
- Rebote de color solo en poses cercanas.

## Física y timing (a 30 fps)
- Curvas asimétricas: entrada rápida, frenado seco, overshoot corto.
- Cadena secundaria: torso -> cuello/cabeza -> capucha -> cordones.
- Los cordones llegan 2-4 frames tarde (a 30 fps) y amortiguan.
- Micro-respiro: parpadeo asimétrico + leve cambio de peso en planos estáticos.

## Mirada y cámara
- Mirada frontal o 3/4 hacia cámara.
- En walk: torso en 3/4 con cabeza compensando hacia cámara.

## Parallax
- Fondo con menos contraste y detalle que el personaje.
- Parallax sutil, acompañando el giro de torso/cabeza.

## Rasgos faciales
- Ojos estilizados (no fotorrealistas), cejas expresivas, boca natural.

## Lip sync
- La boca se mueve al ritmo de la voz.
- Formas básicas: cerrada, abierta, redonda, sonrisa.
- Sincronizar con el audio (visemas por fonema).
- Formas exageradas (cartoon) leen mejor que realistas.
- Mantener cada forma al menos 2 frames.
- Adelantar la boca 1-2 frames al sonido.

## Gestos
- Las manos se mueven al ritmo de la voz.
- Un gesto por frase clave.
- Sincronizar con el inicio de cada frase.

## Expresiones
- Idle, talk, walk, wave, point, happy.
- Duda/sorpresa (cejas arriba, boca abierta).
- Neutro-serio (cejas bajas, boca cerrada).

## Reglas
- Sin pixel art, sin cuadrículas, sin bordes dentados.
- Anti-aliasing limpio.
- Sin marcas de agua.
- Sin texturas de ruido metálico en la piel.
- Sin hiperdetalle fotorrealista.