# RunbookShield demo film

`RunbookShield-demo.mp4` is a 1080p, about 3-minute film with narration, motion graphics, an original score and real
screen recordings from the demo site. `RunbookShield-demo.srt` holds the captions; upload it to YouTube alongside the video.

Everything is generated locally. There are no paid services or API keys, and no stock assets.

| Step | Tool | Output |
|---|---|---|
| 1. Narration | `voice.py`: [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M), an open-source neural TTS (Apache-2.0), voice `af_heart` | `motion/public/vo/*.wav`, `motion/src/vo.json` |
| 2. Timeline | `plan.py`: merges `motion/src/scenes.json` (cuts, speeds, where each line lands) with narration lengths | `motion/src/timeline.json`, `.srt` |
| 3. Score + SFX | `sound.py`: music and effects synthesised from sine/noise in numpy, timed to the scene boundaries | `motion/public/sfx/*.wav` |
| 4. Film | `motion/`: [Remotion](https://remotion.dev) (React), which animates the layouts, camera moves and callouts over the raw recordings | `motion/out/film.mp4` |
| 5. Master | ffmpeg `loudnorm` to −14 LUFS (YouTube level) | `RunbookShield-demo.mp4` |

## Rebuild

```bash
cd demo
python3.13 -m venv .tts && .tts/bin/pip install kokoro-onnx soundfile numpy
# model + voices (Hugging Face mirror is much faster than GitHub releases)
mkdir -p .tts/models && cd .tts/models
curl -LO https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/onnx/model.onnx
curl -L -o af_heart.bin https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/voices/af_heart.bin
cd ../..

.tts/bin/python voice.py      # edit SCRIPT in voice.py to change what is said
python3 plan.py               # edit motion/src/scenes.json to change cuts / timing
.tts/bin/python sound.py
cd motion && npm install && npx remotion studio src/index.ts      # live preview in the browser
npx remotion render src/index.ts Film out/film.mp4 --codec=h264 --crf=16 --audio-codec=aac --audio-bitrate=320k
cd .. && ffmpeg -i motion/out/film.mp4 -c:v copy -af loudnorm=I=-14:TP=-1.5:LRA=11 -c:a aac -b:a 256k RunbookShield-demo.mp4
```

`raw/` holds the original screen recordings (made on a Jira + Confluence demo site, work item ITO-9642). They and the rendered
video are not committed because of their size; the finished film is on YouTube.
Remotion is free for individuals and companies of up to 3 people; see remotion.dev/license.
