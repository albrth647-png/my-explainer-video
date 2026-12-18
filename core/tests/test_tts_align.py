import json
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "audio"))
import tts_align


class TtsAlignTests(unittest.TestCase):
    def test_resolve_voice_defaults(self):
        self.assertEqual(tts_align.resolve_voice("es"), "es-MX-DaliaNeural")
        self.assertEqual(tts_align.resolve_voice("es-male"), "es-MX-JorgeNeural")
        self.assertEqual(tts_align.resolve_voice("en"), "en-US-ChristopherNeural")
        self.assertEqual(tts_align.resolve_voice("zh"), "zh-CN-YunxiNeural")
        self.assertEqual(tts_align.resolve_voice("unknown"), "es-MX-DaliaNeural")

    def test_format_srt_time(self):
        self.assertEqual(tts_align.format_srt_time(0), "00:00:00,000")
        self.assertEqual(tts_align.format_srt_time(1.5), "00:00:01,500")
        self.assertEqual(tts_align.format_srt_time(61.25), "00:01:01,250")

    def test_group_words_to_cues(self):
        words = [
            {"text": "Hola", "start": 0.0, "end": 0.3},
            {"text": "mundo", "start": 0.3, "end": 0.6},
            {"text": "de", "start": 0.6, "end": 0.7},
            {"text": "prueba", "start": 0.7, "end": 1.0},
        ]
        cues = tts_align.group_words_to_cues(words)
        self.assertEqual(len(cues), 1)
        self.assertEqual(cues[0]["text"], "Hola mundo de prueba")
        self.assertEqual(len(cues[0]["words"]), 4)

    def test_group_words_respects_char_limit(self):
        words = [{"text": "palabra", "start": i * 0.2, "end": i * 0.2 + 0.15} for i in range(12)]
        cues = tts_align.group_words_to_cues(words, max_words=100, max_chars=20)
        self.assertGreater(len(cues), 1)
        for cue in cues:
            self.assertLessEqual(len(cue["text"]), 28)

    def test_group_words_empty(self):
        self.assertEqual(tts_align.group_words_to_cues([]), [])

    def test_write_srt(self):
        import tempfile
        cues = [{"start": 0.0, "end": 1.0, "text": "Hola"}]
        with tempfile.NamedTemporaryFile("w+", suffix=".srt", delete=False) as f:
            path = f.name
        try:
            tts_align.write_srt(cues, path)
            with open(path, encoding="utf-8") as f:
                content = f.read()
            self.assertIn("00:00:00,000 --> 00:00:01,000", content)
            self.assertIn("Hola", content)
        finally:
            os.remove(path)


if __name__ == "__main__":
    unittest.main()
