# Componentes estándar — `core/components`

Componentes parametrizables sobre Canvas 2D y el contrato `seekTo(t)` de `stage.js`.
Cada componente es determinista: el mismo `t` produce el mismo cuadro.

## Estructura

```text
core/components/
├── _shared.js          # Validación común de props
├── _registry.js        # Registro de componentes disponibles
├── preview.js          # Monta un componente en un escenario 9:16
├── preview.html        # Preview con ?component=ProductHero
├── assets/
│   └── product-placeholder.svg
└── <Nombre>/
    ├── component.js    # draw(stage, props, t, duration)
    ├── schema.js       # defaultProps + validate(props)
    └── preview.html    # Preview del componente
```

## Catálogo de componentes (Fase 3 — 16 componentes)

| Componente | Props principales | Uso |
|---|---|---|
| `ProductHero` | `title`, `subtitle`, `price`, `bg`, `accent`, `focusX`, `focusY`, `motion`, `showShadow`, `image` | Foto o recorte del producto con fondo de estudio, luz, sombra y cámara lenta. |
| `PhotoKenBurns` | `image`, `title`, `subtitle`, `bg`, `accent`, `focusX`, `focusY` | Foto a pantalla completa con paneo y zoom lento. |
| `KineticHook` | `words`, `highlight`, `bg`, `accent`, `textColor`, `align`, `motion` | Gancho con palabras escalonadas que entran con golpe. |
| `BenefitCards` | `title`, `benefits`, `bg`, `accent` | De 1 a 3 tarjetas de beneficios con entrada escalonada. |
| `FeatureCallout` | `image`, `title`, `detail`, `bg`, `accent`, `focusX`, `focusY`, `zoom` | Lupa sobre un detalle del producto con flecha y tarjeta de texto. |
| `BeforeAfter` | `beforeImage`, `afterImage`, `title`, `beforeLabel`, `afterLabel`, `bg`, `accent` | Comparación antes/después con barrido vertical animado. |
| `PriceTag` | `label`, `price`, `compareAt`, `currency`, `note`, `bg`, `accent` | Tarjeta de oferta con contador de precio y precio anterior. |
| `StarRating` | `title`, `rating`, `reviews`, `bg`, `accent` | Prueba social con 5 estrellas, nota y número de reseñas. |
| `StepFlow` | `title`, `steps`, `bg`, `accent` | Pasos numerados con línea conectora. |
| `EndCardCTA` | `title`, `price`, `cta`, `bg`, `accent`, `icon`, `showRating` | Tarjeta final con precio, estrellas y botón con pulso. |
| `Transitions` | `kind` (`fade`, `dip`, `slide`, `push`, `rise`, `zoom`, `wipe`), `direction`, `color`, `accent`, `transition` | Cortinilla de transición a pantalla completa. |
| `Captions` | `lines` (máx. 2), `highlight`, `position`, `bg`, `accent`, `textColor` | Panel de subtítulos con una línea resaltada. |
| `Backgrounds` | `kind` (`studio`, `light`, `neon`, `paper`), `bg`, `accent` | Fondos base reutilizables. |
| `BadgeLoop` | `label`, `sublabel`, `icon`, `bg`, `accent` | Sello o sticker con anillo giratorio y pulso. |
| `LogoReveal` | `brand`, `tagline`, `logo`, `bg`, `accent` | Cierre de marca con logo o monograma y tagline. |
| `BloomOverlay` | `intensity`, `radius`, `threshold`, `color`, `mode` | Overlay de bloom/glow inspirado en CapCut bloomEffectMaterial. Solo actúa sobre píxeles brillantes. |
| `SceneStage` | `image`, `title`, `subtitle`, `price`, `bg`, `accent`, `motion`, `scrim` | Escena precompuesta a pantalla completa (producto real sobre fondo del catálogo) con cámara lenta y texto encima. |

## Contrato

```js
export function draw(stage, props, t, duration) { ... }
```

- `stage`: instancia de `ExplainerStage` (`ctx`, `W`, `H`, `safe`, `isPortrait`, `drawText`, `drawChip`).
- `props`: objeto validado por `schema.js`; `image` es un asset de ejecución opcional.
- `t`: tiempo en segundos.
- `duration`: duración total del video en segundos.
- Todo texto visible se dibuja con `stage.drawText` o `stage.drawChip` para que `readcheck` lo registre.
- Todo texto debe quedar dentro de `stage.safe`.

## Preview local

Con el servidor estático del motor:

```bash
npm run preview
# abrir http://localhost:4173/core/components/preview.html?component=ProductHero
# o core/components/ProductHero/preview.html
```

La vista previa visual requiere navegador. En el entorno sin navegador, las pruebas de `core/tests/components.test.mjs` validan dibujo, zona segura y determinismo con un contexto simulado.
