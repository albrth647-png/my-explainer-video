"""CLI entry point for ManimGX product 3D render (Phase D).

Invokes the `manimgx` CLI to render the scene to MP4, then integrates
audio (Edge TTS) and QA (qc-video.mjs).

Usage:
    python core/product3d/render.py --job job.json --out out.mp4
"""
import sys
import json
import argparse
import time
import os
import subprocess

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def run_cmd(cmd, env=None, cwd=None):
    return subprocess.run(cmd, capture_output=True, text=True, env=env or os.environ, cwd=cwd)


def main():
    parser = argparse.ArgumentParser(description="Render product 3D with ManimGX")
    parser.add_argument("--job", required=True, help="Path to job JSON")
    parser.add_argument("--out", required=True, help="Output MP4 path")
    args = parser.parse_args()

    t0 = time.time()
    with open(args.job) as f:
        job = json.load(f)

    # Validate engine
    if job.get("engine") != "manimgx":
        print(json.dumps({"error": "engine must be 'manimgx'"}))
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

    product = job.get("product", {})
    title = product.get("title", "Producto")
    price = product.get("price", "")
    benefits = product.get("benefits", [])
    benefit = benefits[0] if benefits else ""
    cta = product.get("cta", "Compra ahora")
    script = job.get("script", "")
    lang = job.get("lang", "es")
    voice = job.get("voice", "")

    env = os.environ.copy()
    env["DURATION"] = str(duration)
    env["SHAPE"] = shape
    env["MATERIAL"] = material
    env["TITLE"] = str(title)
    env["PRICE"] = str(price)
    env["BENEFIT"] = str(benefit)
    env["CTA"] = str(cta)
    photo = p3d.get("labelTexture", "")
    if photo:
        env["PHOTO_PATH"] = photo

    scene_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "scene.py")
    video_no_audio = args.out.replace(".mp4", "_noaudio.mp4")
    cmd = [
        "manimgx", "render", scene_path, "Product3DScene",
        "-r", f"{w}x{h}",
        "--fps", str(fps),
        "-o", video_no_audio,
    ]

    proc = run_cmd(cmd, env=env)
    elapsed_render = round(time.time() - t0, 2)

    if proc.returncode != 0:
        print(json.dumps({
            "error": "render failed",
            "returncode": proc.returncode,
            "stderr": proc.stderr[-1000:],
            "elapsed_seconds": elapsed_render,
        }))
        sys.exit(1)

    # D.1: Generate voice (Edge TTS) if script provided
    audio_path = None
    if script:
        voice_wav = args.out.replace(".mp4", "_voice.wav")
        tts_err = ""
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
            tts_err = str(e)
        if tts_proc is not None and tts_proc.returncode == 0 and os.path.exists(voice_wav):
            audio_path = voice_wav
        else:
            err_msg = tts_err if tts_proc is None else (tts_proc.stderr[-500:] or tts_proc.stdout[-500:])
            print(json.dumps({
                "error": "tts failed",
                "stderr": err_msg,
            }))
            sys.exit(1)

    # D.3: Mux video + audio with FFmpeg
    if audio_path:
        mux_cmd = [
            "ffmpeg", "-y",
            "-i", video_no_audio,
            "-i", audio_path,
            "-c:v", "copy",
            "-c:a", "aac",
            "-af", "loudnorm=I=-14:TP=-1.5:LRA=11",
            "-shortest",
            args.out,
        ]
        mux_proc = run_cmd(mux_cmd)
        if mux_proc.returncode != 0:
            print(json.dumps({
                "error": "mux failed",
                "stderr": mux_proc.stderr[-500:],
            }))
            sys.exit(1)
    else:
        # No audio: just rename
        os.rename(video_no_audio, args.out)

    # D.4: Apply qc-video.mjs (if exists)
    qc_path = os.path.join(REPO_ROOT, "core", "render", "qc-video.mjs")
    qc_result = None
    if os.path.exists(qc_path):
        qc_cmd = ["node", qc_path, args.out]
        qc_proc = run_cmd(qc_cmd, cwd=REPO_ROOT)
        qc_result = {
            "returncode": qc_proc.returncode,
            "stdout": qc_proc.stdout[-300:],
            "stderr": qc_proc.stderr[-300:],
        }
        if qc_proc.returncode != 0:
            print(json.dumps({
                "error": "qc failed",
                "qc": qc_result,
            }))
            sys.exit(1)

    # Cleanup intermediate files
    for f in [video_no_audio]:
        if f != args.out and os.path.exists(f):
            os.remove(f)

    elapsed = round(time.time() - t0, 2)
    meta = {
        "out": args.out,
        "duration": duration,
        "fps": fps,
        "size": size,
        "elapsed_seconds": elapsed,
        "audio": bool(audio_path),
        "qc": qc_result,
    }
    print(json.dumps(meta))


if __name__ == "__main__":
    main()
