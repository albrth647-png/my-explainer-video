# HyperShader Product Stage

A product emerges from a WebGPU aurora background through a WebGL2 displacement warp, framed by SDF iris transitions, motion blur on camera orbit, and an audio-reactive halo. The product photo (shoe.png) sits on a reflective stage under a cinematic light leak.

| Time | Shot |
| --- | --- |
| 0–5 s | Aurora background fades in. Product emerges with displacement warp. SDF iris reveal. |
| 5–10 s | Camera orbit with motion blur. Floating metrics with halftone overlay. |
| 10–15 s | Grade split reveal (flat vs graded) of the product. Whip-pan shader transition. |
| 15–20 s | Pull-back. CTA pill. Confetti with chromatic-split shader. Lockup. |

The shared product stage supplies the reflective floor, ambient light, and camera rig. The demo adds aurora background, displacement kernel, shader transitions, motion blur, and audio-reactive halo. The payload binder accepts the CLI's encoded query and live studio messages. Text fits the normalized payload in either aspect.

## Advanced features used (HyperFrames v0.10.44+)

- WebGPU aurora background (36 shaders, MIT license)
- data-vfx-chain: displacement-map + wave-warp (WebGL2 kernels)
- @hyperframes/shader-transitions: SDF iris, whip-pan, chromatic-split
- data-motion-blur on camera orbit (shutter 360)
- Audio-reactive halo (Web Audio API → CSS vars)
- Grade split reveal (flat vs graded)
- Halftone field overlay
