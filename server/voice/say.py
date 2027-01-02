"""How a sentence is said: Kokoro's own voice, with its timing and melody set by profile.json.

Kokoro first decides how long each sound takes and how high it is, and only then makes the sound. Between the two the
profile has its say: so long a breath at each mark, a word with weight longer and higher, and a question that rises.
make_model.py cuts Kokoro into the three parts that stand here for that.
"""
import json, os, re

import numpy as np
import onnxruntime as ort
from misaki import en, espeak

RATE = 24000
FRAME = 0.025
"""The most sounds made in one go, about 20 seconds: what they take of memory grows with them, and Kokoro ends at 510."""
MOST = 250
"""Kokoro begins so many frames late by its own count (KPipeline.join_timestamps)."""
LATE = 3
"""A question's last stressed syllable begins this many semitones under the sentence's usual pitch, and climbs."""
BEGINS_LOW = -2
"""Half frames over which one melody becomes the other, and the pitch in hertz above which a sound has a melody at all."""
JOINS, VOICED = 8, 60
STRESS = 'ˈˌ'
VOWELS = set('AIOQWYaiuæɑɒɔəɛɜɪʊʌᵻɐ')
MARKS = ',;:—….?!'
"""What is answered with yes or no rises to the end. What, why and how come down, as people say them."""
ASKED = re.compile(r'^(?:\W*(?:and|but|so|now|then|or)\W+)?(?:what|which|who|whose|why|how|where|when)\b|\b(?:what|which|why|how|where|who)\b[^,]*\?\W*$', re.I)

"""What stands after a name and never after the word "a": A is, A costs, A can, A and B, A to B."""
AFTER_A_NAME = {'VBZ', 'VBP', 'VBD', 'MD', 'NNS', 'IN', 'TO', 'CC'}

with open(os.path.join(os.path.dirname(__file__), 'profile.json')) as file:
    PROFILE = json.load(file)
HERE = os.environ.get('MODEL', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'model'))
with open(f'{HERE}/vocab.json') as file:
    VOCAB = json.load(file)
"""One style for each number of sounds."""
STYLES = np.load(f'{HERE}/{PROFILE["voice"]}.npy')


# It would tell its maker how it is used.
ort.disable_telemetry_events()


def part(name):
    settings = ort.SessionOptions()
    # What a long sentence took is given back, and the weights stay in their file until they are read.
    settings.enable_cpu_mem_arena = False
    settings.enable_mem_pattern = False
    settings.add_session_config_entry('session.disable_prepacking', '1')
    settings.intra_op_num_threads = int(os.environ.get('THREADS', 0))
    session = ort.InferenceSession(f'{HERE}/{name}.onnx', settings, providers=['CPUExecutionProvider'])
    return lambda **given: session.run(None, given)


lengths_of, melody_of, sound_from = part('lengths'), part('melody'), part('sound')
phonemes_of = en.G2P(british=PROFILE['voice'][0] == 'b', fallback=espeak.EspeakFallback(british=PROFILE['voice'][0] == 'b'), unk='')


def written(tokens):
    return ''.join(token.phonemes + (' ' if token.whitespace else '') for token in tokens).strip()


def parts_of(tokens):
    """In parts of MOST sounds at most, cut after the last mark that lets one fit (KPipeline.en_tokenize)."""
    for token in tokens:
        token.phonemes = token.phonemes or ''
    while tokens:
        size = next((n for n in range(len(tokens)) if len(written(tokens[:n + 1])) > MOST), len(tokens))
        if size < len(tokens):
            cuts = [max((n for n in range(size) if tokens[n].phonemes and tokens[n].phonemes in marks), default=-1) + 1 for marks in ('!.?…', ':;', ',—')]
            size = next((cut for cut in cuts if cut), size) or 1
        yield written(tokens[:size]), tokens[:size]
        tokens = tokens[size:]


def with_changes(changes):
    """The profile with some of it changed, for trying one out."""
    profile = dict(PROFILE)
    for name, value in (changes or {}).items():
        if name in profile:
            profile[name] = {**profile[name], **value} if isinstance(value, dict) else value
    return profile


def put_right(tokens):
    """Two words Kokoro's dictionary takes for others: the name A, which it says as in "a line", and the order "Use"."""
    for n, token in enumerate(tokens):
        after = tokens[n + 1] if n + 1 < len(tokens) else None
        opens = n == 0 or tokens[n - 1].text in '.!?:—'
        if token.text == 'A' and token.phonemes == 'ɐ':
            title = after and after.text[:1].isupper() and len(after.text) > 1
            if not after or after.tag in AFTER_A_NAME or not re.match(r'\w', after.text) or not (opens or title):
                token.phonemes = 'ˈA'
        elif token.text == 'Use' and opens and after and after.text != 'of':
            token.phonemes = 'jˈuz'
    return tokens


def sound_of(phonemes, style, profile, weights, rises):
    """The sound, and how many frames each phoneme takes. `weights`: the phonemes of each word that has weight.
    `rises`: how many semitones over its usual pitch it ends, or 0 to leave it alone."""
    known = [(at, VOCAB[p]) for at, p in enumerate(phonemes) if p in VOCAB]
    token = {at: n + 1 for n, (at, _) in enumerate(known)}
    d, sounds, frames = lengths_of(ids=np.array([[0, *[one for _, one in known], 0]]), style=style)
    frames = frames / profile['speed']

    for word in weights:
        for at in word:
            if phonemes[at] in VOWELS and at in token:
                frames[token[at]] *= profile['weight']['longer']
    # Rounded along the way and not one by one, or a slower voice would be hardly slower.
    frames = np.diff(np.round(np.cumsum(frames)), prepend=0).clip(1)
    for at, p in enumerate(phonemes):
        last = at == max(token, default=0)
        if p in MARKS and at in token and not last:
            space = token.get(at + 1) if phonemes[at + 1:at + 2] == ' ' else None
            short = profile['breaths'].get(p, 0) / 1000 / FRAME - frames[token[at]] - (frames[space] if space else 0)
            frames[token[at]] += max(0, round(float(short)))
    frames = frames.astype(int)

    pitch, loud = melody_of(d=np.repeat(d, frames, axis=-1), style=style)
    pitch, loud = pitch[0].copy(), loud[0].copy()
    ends = ((np.cumsum(frames) - min(LATE, frames[0])) * 2).clip(0)
    half = lambda at: (int(ends[token[at] - 1]), int(ends[token[at]]))

    lift = np.zeros(len(pitch))
    for word in weights:
        inside = [half(at) for at in word if at in token]
        if inside:
            a, z = inside[0][0], inside[-1][1]
            shape = np.sin(np.linspace(0, np.pi, z - a + 2))[1:-1]
            lift[a:z] += profile['weight']['higher'] * shape
            loud[a:z] += np.log(profile['weight']['louder']) * shape
    pitch = pitch * 2 ** (lift / 12)
    spoken = [at for at in token if phonemes[at] in VOWELS]
    if rises and spoken:
        stressed = [at for at in spoken if any(p in STRESS for p in phonemes[max(0, at - 3):at])]
        voiced = pitch > VOICED
        a = half((stressed or spoken)[-1])[0]
        z = max(a + 2, int(np.flatnonzero(voiced).max()) + 1 if voiced.any() else 0)
        # Of an even number of them, the lower of the two in the middle.
        usual = np.sort(pitch[voiced])[(voiced.sum() - 1) // 2] if voiced.any() else 0
        climb = np.zeros(len(pitch))
        climb[a:z] = np.linspace(0, 1, z - a)[: len(climb) - a]
        goal = usual * 2 ** ((BEGINS_LOW + (rises - BEGINS_LOW) * climb) / 12)
        # Over its first moments the voice's own melody becomes this one.
        mine = np.zeros(len(pitch))
        mine[a:] = 1
        mine[max(0, a - JOINS):a] = np.linspace(0, 1, a - max(0, a - JOINS))
        pitch = np.where(voiced, pitch * (1 - mine) + goal * mine, pitch)
    audio, = sound_from(sounds=np.repeat(sounds, frames, axis=-1), pitch=pitch[None].astype('float32'), loud=loud[None].astype('float32'), style=style)
    return audio, token, frames


def say(words, changes=None):
    """The sound of these words, and when each begins and ends. A word in stars has weight: "*half*,"."""
    profile = with_changes(changes)
    heavy = [n for n, word in enumerate(words) if '*' in word]
    words = [word.replace('*', '') for word in words]
    text, spans = '', []
    for word in words:
        text += ' ' if text and word else ''
        spans.append((len(text), len(text) + len(word)))
        text += word
    if not re.search(r'[.!?:,]["\')]*$', text):
        text += '.'
    asks = text.rstrip('"\') ').endswith('?')
    rises = profile['rises'] if asks and not ASKED.search(text) else 0
    sound, times, off, cursor = [], [], 0.0, 0
    _, tokens = phonemes_of(text)
    parts = [one for one in parts_of(put_right(tokens)) if one[0]]
    for n, (phonemes, tokens) in enumerate(parts):
        phonemes = phonemes[:MOST]
        at, mine = 0, []
        for token in tokens:
            size = len(token.phonemes or '')
            found = text.find(token.text, cursor)
            if found >= 0:
                cursor = found + len(token.text)
                if re.search(r'\w', token.text) and size:
                    mine.append((found, cursor, range(at, min(at + size, len(phonemes)))))
            at += size + (1 if token.whitespace else 0)
        weights = [[p for a, z, where in mine if a < spans[word][1] and z > spans[word][0] for p in where] for word in heavy]
        audio, places, frames = sound_of(phonemes, STYLES[len(phonemes) - 1][None], profile, [w for w in weights if w], rises if n == len(parts) - 1 else 0)
        ends = np.cumsum(frames) - min(LATE, frames[0])
        for a, z, where in mine:
            inside = [places[p] for p in where if p in places]
            if inside:
                times.append((a, z, off + ends[inside[0] - 1] * FRAME, off + ends[inside[-1]] * FRAME))
        sound.append(audio)
        off += len(audio) / RATE
    sound = np.concatenate(sound)
    # It begins with its first sound and ends soon after its last.
    heard = np.flatnonzero(np.abs(sound) > 0.01)
    first, last = (max(0, heard[0] - RATE // 25), min(len(sound), heard[-1] + RATE // 12)) if len(heard) else (0, len(sound))
    sound, begins = sound[first:last], first / RATE
    said, end = [], 0.0
    for a, z in spans:
        mine = [t for t in times if t[0] < z and t[1] > a] if z > a else []
        start = max(end, mine[0][2] - begins) if mine else end
        end = max(start, mine[-1][3] - begins) if mine else end
        said.append([round(float(start), 3), round(float(end), 3)])
    return sound, said
