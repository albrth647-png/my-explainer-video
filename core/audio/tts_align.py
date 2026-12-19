#!/usr/bin/env python3
"""
reelvidra-render · core/audio/tts_align.py
Free neural TTS (Edge TTS) + word/sentence timestamp alignment.
Defaults to Latin American Spanish (es-MX-DaliaNeural / es-MX-JorgeNeural).
Retries Edge TTS up to 3 times and fails closed when no voice or cues are produced.
"""

import argparse
import asyncio
import json
import os
import subprocess
import tempfile
import time

MAX_ATTEMPTS = 3
RETRY_DELAY_SECONDS = 1.5
MAX_CUE_WORDS = 6
MAX_CUE_CHARS = 48

LEAD_PUNCT = "¿¡\"'«(["
TRAIL_PUNCT = ".,;:!?…\"'»)]"
SENTENCE_END = (".", "!", "?", "…", "。", "！", "？")
CLAUSE_END = (",", ";", ":", "—")

DEFAULT_VOICES = {
    "es": "es-MX-DaliaNeural",
    "es-mx": "es-MX-DaliaNeural",
    "es-female": "es-MX-DaliaNeural",
    "es-male": "es-MX-JorgeNeural",
    "en": "en-US-ChristopherNeural",
    "en-female": "en-US-AriaNeural",
    "zh": "zh-CN-YunxiNeural",
    "zh-female": "zh-CN-XiaoxiaoNeural",
}


def resolve_voice(lang: str = "es", voice: str = None) -> str:
    if voice:
        return voice
    key = (lang or "es").strip().lower()
    if key in DEFAULT_VOICES:
        return DEFAULT_VOICES[key]
    if key.startswith("es"):
        return DEFAULT_VOICES["es"]
    if key.startswith("en"):
        return DEFAULT_VOICES["en"]
    if key.startswith("zh"):
        return DEFAULT_VOICES["zh"]
    return DEFAULT_VOICES["es"]


def format_srt_time(sec: float) -> str:
    ms_total = max(0, int(round(sec * 1000)))
    hrs = ms_total // 3600000
    rem = ms_total % 3600000
    mins = rem // 60000
    rem %= 60000
    secs = rem // 1000
    ms = rem % 1000
    return f"{hrs:02d}:{mins:02d}:{secs:02d},{ms:03d}"


def write_srt(cues: list, srt_path: str):
    lines = []
    for idx, c in enumerate(cues, 1):
        lines.append(str(idx))
        lines.append(f"{format_srt_time(c['start'])} --> {format_srt_time(c['end'])}")
        lines.append(c["text"])
        lines.append("")
    with open(srt_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))


async def synthesize_edge_tts(text: str, voice: str, rate: str, pitch: str, out_mp3: str):
    import edge_tts

    communicate = edge_tts.Communicate(text, voice=voice, rate=rate, pitch=pitch, boundary="WordBoundary")
    words = []
    sentences = []
    with open(out_mp3, "wb") as audio_f:
        async for chunk in communicate.stream():
            ctype = chunk.get("type")
            if ctype == "audio":
                audio_f.write(chunk["data"])
            elif ctype == "WordBoundary":
                offset_s = chunk["offset"] / 10_000_000.0
                dur_s = chunk["duration"] / 10_000_000.0
                words.append({"text": chunk["text"], "start": round(offset_s, 3), "end": round(offset_s + dur_s, 3)})
            elif ctype == "SentenceBoundary":
                offset_s = chunk["offset"] / 10_000_000.0
                dur_s = chunk["duration"] / 10_000_000.0
                sentences.append({"text": chunk["text"], "start": round(offset_s, 3), "end": round(offset_s + dur_s, 3)})
    return words, sentences


def _cue_char_len(words: list) -> int:
    return sum(len(str(w.get("text", ""))) for w in words) + max(0, len(words) - 1)


def _split_script_tokens(script: str) -> list:
    """Split the original script into words with their leading/trailing punctuation."""
    tokens = []
    for raw in str(script or "").split():
        lead = ""
        trail = ""
        word = raw
        while word and word[0] in LEAD_PUNCT:
            lead += word[0]
            word = word[1:]
        while word and word[-1] in TRAIL_PUNCT:
            trail = word[-1] + trail
            word = word[:-1]
        if word:
            tokens.append({"base": word.lower(), "lead": lead, "trail": trail})
    return tokens


def attach_script_punctuation(words: list, script: str) -> list:
    """Edge TTS word boundaries drop punctuation. Recover it from the script."""
    tokens = _split_script_tokens(script)
    if not tokens or not words:
        return words
    positional = len(tokens) == len(words)
    out = []
    cursor = 0
    for index, w in enumerate(words):
        raw = str(w.get("text") or "").strip()
        clean = raw.lower().strip(LEAD_PUNCT + TRAIL_PUNCT)
        match = None
        for j in range(cursor, min(len(tokens), cursor + 4)):
            if tokens[j]["base"] == clean:
                match = j
                break
        if match is None and positional:
            match = index
        if match is None:
            out.append(dict(w))
            continue
        token = tokens[match]
        cursor = match + 1
        item = dict(w)
        item["text"] = f"{token['lead']}{raw}{token['trail']}"
        out.append(item)
    return out


def group_words_to_cues(words: list, max_words: int = MAX_CUE_WORDS, max_chars: int = MAX_CUE_CHARS,
                        script: str = None) -> list:
    if not words:
        return []
    if script:
        words = attach_script_punctuation(words, script)
    cues = []
    buf = []

    def flush():
        cues.append({
            "start": buf[0]["start"],
            "end": max(buf[-1]["end"], round(buf[0]["start"] + 0.45, 3)),
            "text": " ".join(x["text"] for x in buf),
            "words": buf[:],
        })
        buf.clear()

    for w in words:
        buf.append(w)
        text = str(w.get("text") or "")
        ends_sentence = text.endswith(SENTENCE_END)
        ends_clause = text.endswith(CLAUSE_END)
        if (ends_sentence or len(buf) >= max_words or _cue_char_len(buf) >= max_chars
                or (ends_clause and len(buf) >= 3)):
            flush()
    if buf:
        flush()
    return cues


def probe_duration(media_path: str) -> float:
    out = subprocess.check_output([
        "ffprobe",
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        media_path,
    ], text=True).strip()
    return float(out)


def generate_voiceover(text: str, out_wav: str, out_json: str = None, out_srt: str = None,
                       lang: str = "es", voice: str = None, rate: str = "+0%", pitch: str = "+0Hz") -> dict:
    chosen_voice = resolve_voice(lang, voice)
    os.makedirs(os.path.dirname(os.path.abspath(out_wav)), exist_ok=True)

    words = []
    sentences = []
    cues = []
    dur = 0.0
    last_error = None

    for attempt in range(1, MAX_ATTEMPTS + 1):
        tmp_mp3 = None
        try:
            with tempfile.NamedTemporaryFile(suffix=".mp3", delete=False) as tf:
                tmp_mp3 = tf.name
            words, sentences = asyncio.run(synthesize_edge_tts(text, chosen_voice, rate, pitch, tmp_mp3))
            if not os.path.exists(tmp_mp3) or os.path.getsize(tmp_mp3) <= 512:
                raise RuntimeError("Edge TTS returned an empty audio stream")
            cues = group_words_to_cues(words, script=text) if words else [
                {"start": s["start"], "end": s["end"], "text": s["text"]} for s in sentences
            ]
            if not cues:
                raise RuntimeError("Edge TTS returned no word or sentence timings")
            subprocess.run([
                "ffmpeg", "-y", "-i", tmp_mp3, "-ar", "48000", "-ac", "2", out_wav
            ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            dur = probe_duration(out_wav)
            if dur <= 0.05:
                raise RuntimeError("Edge TTS produced a zero-length voice track")
            break
        except Exception as exc:
            last_error = exc
            if os.path.exists(out_wav):
                try:
                    os.unlink(out_wav)
                except OSError:
                    pass
            if attempt < MAX_ATTEMPTS:
                time.sleep(RETRY_DELAY_SECONDS * attempt)
            else:
                raise RuntimeError(
                    f"Edge TTS failed after {MAX_ATTEMPTS} attempts (voice={chosen_voice}): {exc}"
                ) from exc
        finally:
            if tmp_mp3 and os.path.exists(tmp_mp3):
                try:
                    os.unlink(tmp_mp3)
                except OSError:
                    pass

    payload = {
        "engine": "edge-tts",
        "voice": chosen_voice,
        "lang": lang or "es",
        "duration": round(dur, 3),
        "cues": cues,
        "words": words,
        "sentences": sentences,
    }
    if last_error is not None and not cues:
        raise RuntimeError(f"No voice cues generated: {last_error}")
    if out_json:
        with open(out_json, "w", encoding="utf-8") as f:
            json.dump(payload, f, indent=2, ensure_ascii=False)
    if out_srt and cues:
        write_srt(cues, out_srt)
    return payload


def main():
    p = argparse.ArgumentParser(description="Generate neural TTS voiceover + word-aligned captions (Edge TTS)")
    p.add_argument("--text", help="Narration script text")
    p.add_argument("--script-file", help="Path to text file containing narration")
    p.add_argument("--lang", default="es", help="Language preset: es, es-female, es-male, en, en-female, zh, zh-female")
    p.add_argument("--voice", default=None, help="Explicit edge-tts voice name (default: es-MX-DaliaNeural)")
    p.add_argument("--rate", default="+0%", help="Speech rate adjustment, e.g. +8%%")
    p.add_argument("--pitch", default="+0Hz", help="Pitch adjustment, e.g. +2Hz")
    p.add_argument("--out-wav", required=True, help="Output 48kHz stereo WAV path")
    p.add_argument("--out-json", default=None, help="Output aligned captions JSON path")
    p.add_argument("--out-srt", default=None, help="Output SRT subtitle path")
    args = p.parse_args()

    text = args.text
    if args.script_file:
        with open(args.script_file, "r", encoding="utf-8") as f:
            text = f.read().strip()
    if not text:
        raise SystemExit("Provide --text or --script-file")

    try:
        res = generate_voiceover(
            text=text,
            out_wav=args.out_wav,
            out_json=args.out_json,
            out_srt=args.out_srt,
            lang=args.lang,
            voice=args.voice,
            rate=args.rate,
            pitch=args.pitch,
        )
    except RuntimeError as exc:
        print(f"TTS error: {exc}", flush=True)
        raise SystemExit(1)

    print(json.dumps({
        "ok": True,
        "engine": res["engine"],
        "voice": res["voice"],
        "duration": res["duration"],
        "cues": len(res["cues"]),
    }))


if __name__ == "__main__":
    main()
