"""CLI entry point for ManimGX product 3D render (Phase D).

Invokes the `manimgx` CLI to render the scene to MP4, then integrates
audio (Edge TTS + mix_master.py for -14 LUFS mix) and QA (qc-video.mjs).

ManimGX ONLY renders the 3D video (product + text). It does NOT handle
audio or quality. Audio and quality are handled by the existing pipeline
(Edge TTS, mix_master.py, FFmpeg, qc-video.mjs) to preserve quality.

Usage:
    python core/product3d/render.py --job job.json --out out.mp4
"""
import sys
import json
import argparse
import time
import os
import subprocess
import logging

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

logging.basicConfig(
    level=logging.INFO,
    format='{"ts":"%(asctime)s","level":"%(levelname)s","msg":"%(message)s"}',
    datefmt="%Y-%m-%dT%H:%M:%SZ",
)
log = logging.getLogger("render3d")


def run_cmd(cmd, env=None, cwd=None):
    return subprocess.run(cmd, capture_output=True, text=True, env=env or os.environ, cwd=cwd)


def size_to_aspect(size):
    w, h = size[0], size[1]
    if w == 1080 and h == 1920:
        return "9:16"
    if w == 1080 and h == 1080:
        return "1:1"
    if w == 1920 and h == 1080:
        return "16:9"
    return ""


def main():
    parser = argparse.ArgumentParser(description="Render product 3D with ManimGX")
    parser.add_argument("--job", required=True, help="Path to job JSON")
    parser.add_argument("--out", required=True, help="Output MP4 path")
    args = parser.parse_args()

    t0 = time.time()
    args.job = os.path.abspath(args.job)
    with open(args.job) as f:
        job = json.load(f)

    video_id = job.get("video_id", "unknown")
    log.info(f"render start video_id={video_id}")

    # Validate engine (manimgx or hybrid both render 3D with ManimGX)
    if job.get("engine") not in ("manimgx", "hybrid"):
        print(json.dumps({"error": "engine must be 'manimgx' or 'hybrid'"}))
        sys.exit(1)

    # Validate product3d
    p3d = job.get("product3d", {})
    shape = p3d.get("shape", "box")
    valid_shapes = {"box", "cylinder", "sphere", "bottle", "pouch"}
    if shape not in valid_shapes:
        print(json.dumps({"error": f"invalid shape: {shape}"}))
        sys.exit(1)

    material = p3d.get("material", "plastic")
    valid_materials = {"plastic", "glass", "metal", "matte"}
    if material not in valid_materials:
        print(json.dumps({"error": f"invalid material: {material}"}))
        sys.exit(1)

    duration = job.get("duration", 15)
    fps = job.get("fps", 30)
    size = job.get("size", [1080, 1920])
    w, h = size[0], size[1]
    aspect = size_to_aspect(size)

    product = job.get("product", {})
    title = product.get("title", "Producto")
    price = product.get("price", "")
    benefits = product.get("benefits", [])
    benefit = benefits[0] if benefits else ""
    cta = product.get("cta", "Compra ahora")
    script = job.get("script", "")
    lang = job.get("lang", "es")
    voice = job.get("voice", "")
    music = job.get("music", "editorial_pulse")
    events = job.get("events", [])

    env = os.environ.copy()
    env["DURATION"] = str(duration)
    env["SHAPE"] = shape
    env["MATERIAL"] = material
    env["TITLE"] = str(title)
    env["PRICE"] = str(price)
    env["BENEFIT"] = str(benefit)
    env["CTA"] = str(cta)
    photo = p3d.get("labelTexture", "")
    if photo and photo.startswith("http"):
        photo_path = args.out.replace(".mp4", "_photo.jpg")
        try:
            import urllib.request
            urllib.request.urlretrieve(photo, photo_path)
            photo = photo_path
            log.info(f"photo downloaded video_id={video_id}")
        except Exception as e:
            log.error(f"photo download failed video_id={video_id} err={e}")
            print(json.dumps({"error": "photo download failed", "stderr": str(e)}))
            sys.exit(1)
    if photo:
        env["PHOTO_PATH"] = photo

    scene_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "scene.py")
    # Make all paths absolute (mix_master.py runs from core/audio/)
    args.out = os.path.abspath(args.out)
    video_no_audio = args.out.replace(".mp4", "_noaudio.mp4")
    cmd = [
        "manimgx", "render", scene_path, "Product3DScene",
        "-r", f"{w}x{h}",
        "--fps", str(fps),
        "-o", video_no_audio,
    ]

    proc = run_cmd(cmd, env=env)
    elapsed_render = round(time.time() - t0, 2)
    log.info(f"manimgx render done video_id={video_id} elapsed={elapsed_render}")

    if proc.returncode != 0:
        log.error(f"render failed video_id={video_id} rc={proc.returncode}")
        print(json.dumps({
            "error": "render failed",
            "returncode": proc.returncode,
            "stderr": proc.stderr[-1000:],
            "elapsed_seconds": elapsed_render,
        }))
        sys.exit(1)

    # D.1: Generate voice (Edge TTS) if script provided
    voice_wav = None
    if script:
        voice_wav = args.out.replace(".mp4", "_voice.wav")
        voice_wav = os.path.abspath(voice_wav)
        tts_cmd = [
            "python", os.path.join(REPO_ROOT, "core", "audio", "tts_align.py"),
            "--text", script,
            "--lang", lang,
            "--out-wav", voice_wav,
        ]
        if voice:
            tts_cmd += ["--voice", voice]
        try:
            tts_proc = run_cmd(tts_cmd, cwd=REPO_ROOT)
        except Exception as e:
            tts_proc = None
            log.error(f"tts exception video_id={video_id} err={e}")
        if tts_proc is not None and tts_proc.returncode == 0 and os.path.exists(voice_wav):
            log.info(f"tts done video_id={video_id}")
        else:
            err_msg = (tts_proc.stderr[-500:] if tts_proc else str(e)) or (tts_proc.stdout[-500:] if tts_proc else "")
            log.error(f"tts failed video_id={video_id}")
            print(json.dumps({
                "error": "tts failed",
                "stderr": err_msg,
            }))
            sys.exit(1)

    # D.2: Mix audio with mix_master.py (voice + BGM + SFX → -14 LUFS)
    mix_wav = None
    if voice_wav or music:
        mix_wav = os.path.abspath(args.out.replace(".mp4", "_mix.wav"))
        events_path = os.path.abspath(args.out.replace(".mp4", "_events.json"))
        with open(events_path, "w") as f:
            json.dump(events, f)
        mix_cmd = [
            "python", os.path.join(REPO_ROOT, "core", "audio", "mix_master.py"),
            "--duration", str(duration),
            "--bgm", music,
            "--events-json", events_path,
            "--out", mix_wav,
        ]
        if voice_wav and os.path.exists(voice_wav):
            mix_cmd += ["--voice", voice_wav]
        audio_cwd = os.path.join(REPO_ROOT, "core", "audio")
        try:
            mix_proc = run_cmd(mix_cmd, cwd=audio_cwd)
        except Exception as e:
            mix_proc = None
            log.error(f"mix exception video_id={video_id} err={e}")
        if mix_proc is not None and mix_proc.returncode == 0 and os.path.exists(mix_wav):
            log.info(f"mix done video_id={video_id}")
        else:
            err_msg = (mix_proc.stderr[-500:] if mix_proc else str(e)) or (mix_proc.stdout[-500:] if mix_proc else "")
            log.error(f"mix failed video_id={video_id}")
            print(json.dumps({
                "error": "mix failed",
                "stderr": err_msg,
            }))
            sys.exit(1)

    # D.3: Mux video + audio with FFmpeg
    has_audio = mix_wav is not None and os.path.exists(mix_wav)
    if has_audio:
        mux_cmd = [
            "ffmpeg", "-y",
            "-i", video_no_audio,
            "-i", mix_wav,
            "-c:v", "copy",
            "-c:a", "aac",
            "-ar", "48000",
            "-ac", "2",
            "-shortest",
            args.out,
        ]
        mux_proc = run_cmd(mux_cmd)
        if mux_proc.returncode != 0:
            log.error(f"mux failed video_id={video_id}")
            print(json.dumps({
                "error": "mux failed",
                "stderr": mux_proc.stderr[-500:],
            }))
            sys.exit(1)
    else:
        os.rename(video_no_audio, args.out)

    # D.5: QA layout (caja segura) - validate job fields
    qa_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "qa.py")
    if os.path.exists(qa_path):
        qa_cmd = ["python", qa_path, "--job", args.job]
        qa_proc = run_cmd(qa_cmd, cwd=REPO_ROOT)
        if qa_proc.returncode != 0:
            log.error(f"qa failed video_id={video_id}")
            print(json.dumps({
                "error": "qa failed",
                "stderr": qa_proc.stderr[-500:],
            }))
            sys.exit(1)
        log.info(f"qa passed video_id={video_id}")

    # D.4: Apply qc-video.mjs
    qc_path = os.path.join(REPO_ROOT, "core", "render", "qc-video.mjs")
    qc_result = None
    if os.path.exists(qc_path):
        qc_cmd = ["node", qc_path, args.out]
        if aspect:
            qc_cmd += ["--aspect", aspect]
        qc_cmd += ["--fps", str(fps)]
        qc_cmd += ["--min-duration", "1"]
        qc_cmd += ["--max-duration", str(max(duration + 5, 60))]
        qc_cmd += ["--min-scene-changes", "0"]
        qc_cmd += ["--max-freeze", "10"]
        if not has_audio:
            qc_cmd += ["--no-audio"]
        qc_proc = run_cmd(qc_cmd, cwd=REPO_ROOT)
        qc_result = {
            "returncode": qc_proc.returncode,
            "stdout": qc_proc.stdout[-300:],
            "stderr": qc_proc.stderr[-300:],
        }
        if qc_proc.returncode != 0:
            log.error(f"qc failed video_id={video_id}")
            print(json.dumps({
                "error": "qc failed",
                "qc": qc_result,
            }))
            sys.exit(1)
        log.info(f"qc passed video_id={video_id}")

    # Cleanup intermediate files
    for f in [video_no_audio, args.out.replace(".mp4", "_voice.wav"),
              args.out.replace(".mp4", "_mix.wav"),
              args.out.replace(".mp4", "_events.json")]:
        if f != args.out and os.path.exists(f):
            os.remove(f)

    elapsed = round(time.time() - t0, 2)
    meta = {
        "out": args.out,
        "duration": duration,
        "fps": fps,
        "size": size,
        "elapsed_seconds": elapsed,
        "audio": has_audio,
        "qc": qc_result,
    }
    log.info(f"render complete video_id={video_id} elapsed={elapsed}")
    print(json.dumps(meta))


if __name__ == "__main__":
    main()
