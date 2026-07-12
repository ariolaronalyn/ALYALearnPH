#!/usr/bin/env python3
"""ALYA voice pack generator — Handbook doc-map item 5 / manual §11.

Generates real neural-voice MP3s for ALYA's fixed voice lines (alya_voice_lines in
seedContent.json), replacing the robotic browser speechSynthesis fallback with natural
Philippine-accented voices via Microsoft's free edge-tts (no API key, no cost).

Lines containing a {name} placeholder are skipped — that placeholder is substituted with the
child's real name at runtime (src/lib/alya.ts), which can't be baked into a static audio file.
Those lines keep using live browser TTS, unchanged.

Usage:
    pip3 install edge-tts
    python3 scripts/generate_voice_pack.py

Idempotent: re-running skips any file that already exists, so it's cheap to re-run after adding
new lines to seedContent.json.
"""
import asyncio
import json
import re
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parent.parent
CONTENT_PATH = ROOT / "src/content/seedContent.json"
AUDIO_DIR = ROOT / "public/audio/alya"

VOICES = {"en": "en-PH-RosaNeural", "fil": "fil-PH-BlessicaNeural"}
CONCURRENCY = 8

NAME_PLACEHOLDER_RE = re.compile(r"\{name\}")


async def generate_one(text: str, voice: str, out_path: Path, sem: asyncio.Semaphore) -> None:
    if out_path.exists():
        return
    async with sem:
        communicate = edge_tts.Communicate(text, voice)
        await communicate.save(str(out_path))
        print(f"  wrote {out_path.relative_to(ROOT)}")


async def main() -> None:
    content = json.loads(CONTENT_PATH.read_text())
    lines = content["alya_voice_lines"]
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    sem = asyncio.Semaphore(CONCURRENCY)

    tasks = []
    skipped_name_lines = 0
    generated_count = 0

    for line in lines:
        text_en = line["text_en"]
        text_fil = line["text_fil"]
        if NAME_PLACEHOLDER_RE.search(text_en) or NAME_PLACEHOLDER_RE.search(text_fil):
            skipped_name_lines += 1
            continue

        code = line["line_code"]
        en_path = AUDIO_DIR / f"{code}_en.mp3"
        fil_path = AUDIO_DIR / f"{code}_fil.mp3"

        tasks.append(generate_one(text_en, VOICES["en"], en_path, sem))
        tasks.append(generate_one(text_fil, VOICES["fil"], fil_path, sem))

        line["audio_url_en"] = f"/audio/alya/{code}_en.mp3"
        line["audio_url_fil"] = f"/audio/alya/{code}_fil.mp3"
        generated_count += 1

    print(f"Generating audio for {generated_count} lines ({len(tasks)} files; {skipped_name_lines} {{name}}-lines skipped, staying on live TTS)...")
    await asyncio.gather(*tasks)

    CONTENT_PATH.write_text(json.dumps(content, indent=2, ensure_ascii=False) + "\n")
    print(f"Updated {CONTENT_PATH.relative_to(ROOT)} with audio_url_en/audio_url_fil.")


if __name__ == "__main__":
    asyncio.run(main())
