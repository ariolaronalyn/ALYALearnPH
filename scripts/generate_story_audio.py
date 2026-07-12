#!/usr/bin/env python3
"""Story narration generator — Phase 8, same free edge-tts pipeline as generate_voice_pack.py.

Generates real neural-voice MP3s for every page of every story in storyCatalog.json (ALYA is
the implicit narrator, so this reuses her two voices). No video production pipeline exists in
this project, so each story is a narrated illustrated slideshow rather than produced video.

Usage:
    pip3 install edge-tts
    python3 scripts/generate_story_audio.py

Idempotent: re-running skips any file that already exists.
"""
import asyncio
import json
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parent.parent
CATALOG_PATH = ROOT / "src/content/storyCatalog.json"
AUDIO_DIR = ROOT / "public/audio/stories"

VOICES = {"en": "en-PH-RosaNeural", "fil": "fil-PH-BlessicaNeural"}
CONCURRENCY = 8


async def generate_one(text: str, voice: str, out_path: Path, sem: asyncio.Semaphore) -> None:
    if out_path.exists():
        return
    async with sem:
        communicate = edge_tts.Communicate(text, voice)
        await communicate.save(str(out_path))
        print(f"  wrote {out_path.relative_to(ROOT)}")


async def main() -> None:
    stories = json.loads(CATALOG_PATH.read_text())
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    sem = asyncio.Semaphore(CONCURRENCY)

    tasks = []
    for story in stories:
        code = story["story_code"]
        for i, page in enumerate(story["pages"]):
            en_path = AUDIO_DIR / f"{code}_p{i}_en.mp3"
            fil_path = AUDIO_DIR / f"{code}_p{i}_fil.mp3"
            tasks.append(generate_one(page["textEn"], VOICES["en"], en_path, sem))
            tasks.append(generate_one(page["textFil"], VOICES["fil"], fil_path, sem))
            page["audioUrlEn"] = f"/audio/stories/{code}_p{i}_en.mp3"
            page["audioUrlFil"] = f"/audio/stories/{code}_p{i}_fil.mp3"

    print(f"Generating audio for {len(stories)} stories ({len(tasks)} files)...")
    await asyncio.gather(*tasks)

    CATALOG_PATH.write_text(json.dumps(stories, indent=2, ensure_ascii=False) + "\n")
    print(f"Updated {CATALOG_PATH.relative_to(ROOT)} with audioUrlEn/audioUrlFil per page.")


if __name__ == "__main__":
    asyncio.run(main())
