"""The voice: one sentence in, its sound out. The course server (src/voice.ts) asks it for each sentence once and keeps the
answer, so it may be slow, and Syntax works without it.

    pip install -r requirements.txt      (and ffmpeg on the path)
    PORT=8880 python serve.py            then VOICE_URL=http://127.0.0.1:8880 for the course server

POST / {"words": ["Take", "x", "from", "both", "sides."]} gives {"audio": base64 m4a, "words": [[begins, ends], ...] in
seconds, "mouth": "0000132..."}: for 30 moments a second, how loud it is and how wide the mouth is, each from 0 to 9.
"""
import base64, json, os, re, subprocess, tempfile, warnings
from http.server import BaseHTTPRequestHandler, HTTPServer

warnings.filterwarnings('ignore')
import numpy as np
import soundfile as sf
from kokoro import KPipeline

RATE, MOMENTS = 24000, 30
VOICE = os.environ.get('VOICE', 'af_heart')
pipeline = KPipeline(lang_code=VOICE[0], repo_id='hexgrad/Kokoro-82M')


def mouth_of(sound):
    """How it looks to say this: read from the sound itself."""
    step, half = RATE // MOMENTS, RATE // 40
    wide = np.pad(sound, half)
    loud, bright = [], []
    for at in range(0, len(sound), step):
        part = wide[at:at + half * 2] * np.hanning(half * 2)[:len(wide[at:at + half * 2])]
        power = np.abs(np.fft.rfft(part)) ** 2
        hz = np.fft.rfftfreq(len(part), 1 / RATE)
        loud.append(np.sqrt(np.mean(part ** 2)))
        voiced = (hz > 200) & (hz < 3600)
        bright.append(float((hz[voiced] * power[voiced]).sum() / (power[voiced].sum() + 1e-9)))
    loud, bright = np.array(loud), np.array(bright)
    open_ = np.clip(loud / (np.percentile(loud, 93) + 1e-6), 0, 1) ** 0.75
    open_[loud < 0.006] = 0
    spread = np.clip((bright - 450) / 1100, 0, 1)
    return ''.join(f'{round(a * 9)}{round(b * 9)}' for a, b in zip(open_, spread))


def say(words):
    text, spans = '', []
    for word in words:
        text += ' ' if text and word else ''
        spans.append((len(text), len(text) + len(word)))
        text += word
    if not re.search(r'[.!?:,]$', text):
        text += '.'
    sound, tokens, off, cursor = [], [], 0.0, 0
    for result in pipeline(text, voice=VOICE, speed=1.0, split_pattern=None):
        for token in result.tokens:
            at = text.find(token.text, cursor)
            if at < 0:
                continue
            cursor = at + len(token.text)
            if token.start_ts is not None and token.end_ts is not None:
                tokens.append((at, cursor, off + token.start_ts, off + token.end_ts))
        part = result.audio.numpy()
        sound.append(part)
        off += len(part) / RATE
    sound = np.concatenate(sound)
    # It begins with its first sound and ends soon after its last.
    heard = np.flatnonzero(np.abs(sound) > 0.01)
    first, last = (max(0, heard[0] - RATE // 25), min(len(sound), heard[-1] + RATE // 12)) if len(heard) else (0, len(sound))
    sound, begins = sound[first:last], first / RATE
    times, end = [], 0.0
    for a, z in spans:
        mine = [t for t in tokens if t[0] < z and t[1] > a] if z > a else []
        start = max(end, mine[0][2] - begins) if mine else end
        end = max(start, mine[-1][3] - begins) if mine else end
        times.append([round(start, 3), round(end, 3)])
    with tempfile.TemporaryDirectory() as folder:
        sf.write(f'{folder}/a.wav', sound, RATE)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{folder}/a.wav', '-c:a', 'aac', '-b:a', '56k', '-movflags', '+faststart', f'{folder}/a.m4a'], check=True)
        with open(f'{folder}/a.m4a', 'rb') as file:
            audio = file.read()
    return {'audio': base64.b64encode(audio).decode(), 'words': times, 'mouth': mouth_of(sound)}


class Door(BaseHTTPRequestHandler):
    def answer(self, status, body):
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header('content-type', 'application/json')
        self.send_header('content-length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        self.answer(200, {'ok': True, 'voice': VOICE})

    def do_POST(self):
        try:
            words = json.loads(self.rfile.read(int(self.headers.get('content-length', 0))))['words']
            if not isinstance(words, list) or not 0 < len(words) <= 200 or sum(map(len, words)) > 1000:
                return self.answer(400, {'error': 'words: 1 to 200 words, at most 1000 characters.'})
            self.answer(200, say([str(word) for word in words]))
        except Exception as error:
            self.answer(500, {'error': str(error)[:300]})

    def log_message(self, *_):
        pass


if __name__ == '__main__':
    # Only this computer may ask, unless HOST says otherwise.
    HTTPServer((os.environ.get('HOST', '127.0.0.1'), int(os.environ.get('PORT', 8880))), Door).serve_forever()
