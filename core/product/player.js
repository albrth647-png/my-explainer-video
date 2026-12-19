/**
 * reelvidra-render · core/product/player.js
 * Browser player for composed product jobs. It is deterministic:
 * every frame is a pure function of t.
 */

import { ExplainerStage } from "../runtime/stage.js";
import { registry } from "../components/_registry.js";
import { buildProductHeroScenes, getSceneAt } from "./templates/product-hero.js";
import { buildProductScenes } from "./templates/product-scenes.js";

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load image: ${src}`));
    image.src = src;
  });
}

function resolveImageKey(key, images, logo, sceneImages = {}) {
  if (!key) return null;
  if (key === "logo") return logo;
  if (key.startsWith("scene:")) return sceneImages[key.slice(6)] || null;
  const match = /^photo-(\d+)$/.exec(key);
  if (!match) return null;
  const idx = Number(match[1]) - 1;
  return images[idx] || images[0] || null;
}

export function resolveSceneProps(scene, { images = [], logo = null, sceneImages = {} } = {}) {
  const props = { ...scene.props };
  if (props.imageKey) {
    props.image = resolveImageKey(props.imageKey, images, logo, sceneImages);
    delete props.imageKey;
  }
  return props;
}

function drawTransitionDip(stage, scenes, t, color) {
  const half = 0.2;
  for (let i = 1; i < scenes.length; i++) {
    const boundary = scenes[i].start;
    const distance = Math.abs(t - boundary);
    if (distance >= half) continue;
    const raw = 1 - distance / half;
    const alpha = raw * raw * (3 - 2 * raw);
    const { ctx, W, H } = stage;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
}

export async function startProductVideo(job, captions = []) {
  if (!job || !job.product) throw new Error("Missing product job");
  const usePhotoScenes = job.sceneStyle === "photo-scenes" && Array.isArray(job.scenes) && job.scenes.length > 0;
  const scenes = usePhotoScenes ? buildProductScenes(job) : buildProductHeroScenes(job);
  const stage = new ExplainerStage({
    aspect: job.aspect || "9:16",
    platform: job.platform || "tiktok",
    duration: job.duration,
    fps: job.fps || 30,
    id: job.video_id,
    title: job.product.title,
    bg: job.palette?.bg || "#0B1020",
    captions,
    events: job.events || [],
  });

  const images = await Promise.all((job.photos || []).map((photo) => loadImage(photo.src)));
  const logo = job.logo ? await loadImage(job.logo) : null;
  const sceneImages = {};
  if (usePhotoScenes) {
    await Promise.all((job.scenes || []).map(async (scene) => {
      sceneImages[scene.id] = await loadImage(scene.src);
    }));
  }
  const preparedScenes = scenes.map((scene) => ({
    ...scene,
    resolvedProps: resolveSceneProps(scene, { images, logo, sceneImages }),
  }));

  stage.start((t) => {
    const { scene, localTime } = getSceneAt(preparedScenes, t);
    const entry = registry[scene.component];
    if (!entry) throw new Error(`Unknown component in product timeline: ${scene.component}`);
    entry.draw(stage, scene.resolvedProps, localTime, scene.duration);
    drawTransitionDip(stage, preparedScenes, t, job.palette?.bg || "#0B1020");
    if (captions && captions.length) {
      stage.drawCaptions(t, captions, {
        accent: job.palette?.accent || "#22D3EE",
        bg: "rgba(3,5,10,0.84)",
      });
    }
  });

  return { stage, scenes: preparedScenes };
}
