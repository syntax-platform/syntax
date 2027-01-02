"""The voice: one sentence in, its sound out. The course server (src/voice.ts) asks it for each sentence once and keeps the
answer, so it may be slow, and Syntax works without it.

    pip install -r requirements-make.txt && python make_model.py model               once, and then it is not needed
    pip install --no-deps misaki==0.9.4 && pip install -r requirements.txt           (and ffmpeg on the path)
    PORT=8880 python serve.py            then VOICE_URL=http://127.0.0.1:8880 for the course server

POST / {"words": ["Take", "x", "from", "both", "sides."]} gives {"audio": base64 m4a, "words": [[begins, ends], ...] in
seconds, "mouth": "0000132..."}: for 30 moments a second, how loud it is and how wide the mouth is, each from 0 to 9.
A word in stars has weight: "*half*,". How it says it is profile.json, and "with" changes some of that for one answer.
"""
import base64, json, os, socket, subprocess, tempfile, threading, traceback
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

MOMENTS = 30
one_at_a_time = threading.Lock()
ready = threading.Event()


def load():
    """All that is slow to start, and a first word so that nobody waits for that either."""
    global np, sf, PROFILE, RATE, say
    try:
        import numpy as np
        import soundfile as sf
        from say import PROFILE, RATE, say
        say(['Ready.'])
        ready.set()
    except BaseException:
        traceback.print_exc()
        os._exit(1)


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


def answer_to(words, changes):
    sound, times = say(words, changes)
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
        self.answer(200, {'ok': True, 'profile': PROFILE}) if ready.is_set() else self.answer(503, {'ok': False})

    def do_POST(self):
        try:
            sent = json.loads(self.rfile.read(int(self.headers.get('content-length', 0))))
            words = sent['words']
            if not isinstance(words, list) or not 0 < len(words) <= 200 or sum(map(len, words)) > 1000:
                return self.answer(400, {'error': 'words: 1 to 200 words, at most 1000 characters.'})
            ready.wait()
            with one_at_a_time:
                said = answer_to([str(word) for word in words], sent.get('with'))
            self.answer(200, said)
        except Exception as error:
            self.answer(500, {'error': str(error)[:300]})

    def log_message(self, *_):
        pass


class Server(ThreadingHTTPServer):
    def __init__(self, host, port):
        # "::" is every address, and the one a private network may use.
        self.address_family = socket.AF_INET6 if ':' in host else socket.AF_INET
        super().__init__((host, port), Door)


if __name__ == '__main__':
    # The door opens first: whoever wakes it waits, and is not turned away.
    threading.Thread(target=load, daemon=True).start()
    # Only this computer may ask, unless HOST says otherwise.
    Server(os.environ.get('HOST', '127.0.0.1'), int(os.environ.get('PORT', 8880))).serve_forever()
