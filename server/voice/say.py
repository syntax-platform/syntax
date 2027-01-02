"""How a sentence is said: Kokoro's own voice, with its timing and melody set by profile.json.

Kokoro first decides how long each sound takes and how high it is, and only then makes the sound. Between the two the
profile has its say: so long a breath at each mark, a word with weight longer and higher, and a question that rises.
"""
import json, os, re, warnings

warnings.filterwarnings('ignore')
import numpy as np
import torch
from kokoro import KPipeline

RATE = 24000
FRAME = 0.025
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
pipelines = {}


def pipeline_of(voice):
    lang = voice[0]
    if lang not in pipelines:
        model = next(iter(pipelines.values())).model if pipelines else True
        pipelines[lang] = KPipeline(lang_code=lang, repo_id=PROFILE['engine'], model=model)
    return pipelines[lang]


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


@torch.no_grad()
def sound_of(model, phonemes, style, profile, weights, rises):
    """The sound, and how many frames each phoneme takes. `weights`: the phonemes of each word that has weight.
    `rises`: how many semitones over its usual pitch it ends, or 0 to leave it alone."""
    known = [(at, model.vocab[p]) for at, p in enumerate(phonemes) if p in model.vocab]
    ids = torch.LongTensor([[0, *[one for _, one in known], 0]]).to(model.device)
    token = {at: n + 1 for n, (at, _) in enumerate(known)}
    style = style.to(model.device)
    lengths = torch.full((1,), ids.shape[-1], dtype=torch.long)
    mask = torch.zeros((1, ids.shape[-1]), dtype=torch.bool, device=model.device)
    tone = style[:, 128:]
    hidden = model.bert_encoder(model.bert(ids, attention_mask=(~mask).int())).transpose(-1, -2)
    d = model.predictor.text_encoder(hidden, tone, lengths, mask)
    x, _ = model.predictor.lstm(d)
    frames = torch.sigmoid(model.predictor.duration_proj(x)).sum(axis=-1).squeeze() / profile['speed']

    for word in weights:
        for at in word:
            if phonemes[at] in VOWELS and at in token:
                frames[token[at]] *= profile['weight']['longer']
    # Rounded along the way and not one by one, or a slower voice would be hardly slower.
    frames = torch.diff(torch.round(torch.cumsum(frames, 0)), prepend=torch.zeros(1)).clamp(min=1)
    for at, p in enumerate(phonemes):
        last = at == max(token, default=0)
        if p in MARKS and at in token and not last:
            space = token.get(at + 1) if phonemes[at + 1:at + 2] == ' ' else None
            short = profile['breaths'].get(p, 0) / 1000 / FRAME - frames[token[at]] - (frames[space] if space else 0)
            frames[token[at]] += max(0, round(float(short)))
    frames = frames.long()

    path = torch.zeros((ids.shape[1], int(frames.sum())), device=model.device)
    path[torch.repeat_interleave(torch.arange(ids.shape[1]), frames), torch.arange(path.shape[1])] = 1
    path = path.unsqueeze(0)
    pitch, loud = model.predictor.F0Ntrain(d.transpose(-1, -2) @ path, tone)
    ends = ((torch.cumsum(frames, 0) - min(LATE, int(frames[0]))) * 2).clamp(min=0)
    half = lambda at: (int(ends[token[at] - 1]), int(ends[token[at]]))

    lift = np.zeros(pitch.shape[-1])
    for word in weights:
        inside = [half(at) for at in word if at in token]
        if inside:
            a, z = inside[0][0], inside[-1][1]
            shape = np.sin(np.linspace(0, np.pi, z - a + 2))[1:-1]
            lift[a:z] += profile['weight']['higher'] * shape
            loud[:, a:z] += float(np.log(profile['weight']['louder'])) * torch.tensor(shape, dtype=loud.dtype)
    pitch = pitch * torch.tensor(2 ** (lift / 12), dtype=pitch.dtype, device=pitch.device)
    spoken = [at for at in token if phonemes[at] in VOWELS]
    if rises and spoken:
        stressed = [at for at in spoken if any(p in STRESS for p in phonemes[max(0, at - 3):at])]
        voiced = pitch[0] > VOICED
        a = half((stressed or spoken)[-1])[0]
        z = max(a + 2, int(torch.nonzero(voiced).max()) + 1 if voiced.any() else 0)
        usual = pitch[0][voiced].median() if voiced.any() else 0
        climb = torch.zeros_like(pitch[0])
        climb[a:z] = torch.linspace(0, 1, z - a)[: len(climb) - a]
        goal = usual * 2 ** ((BEGINS_LOW + (rises - BEGINS_LOW) * climb) / 12)
        # Over its first moments the voice's own melody becomes this one.
        mine = torch.zeros_like(pitch[0])
        mine[a:] = 1
        mine[max(0, a - JOINS):a] = torch.linspace(0, 1, a - max(0, a - JOINS))
        pitch[0] = torch.where(voiced, pitch[0] * (1 - mine) + goal * mine, pitch[0])
    sounds = model.text_encoder(ids, lengths, mask) @ path
    audio = model.decoder(sounds, pitch, loud, style[:, :128]).squeeze().cpu().numpy()
    return audio, {at: n for at, n in token.items()}, frames.cpu().numpy()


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
    pipeline = pipeline_of(profile['voice'])
    pack = pipeline.load_voice(profile['voice'])
    sound, times, off, cursor = [], [], 0.0, 0
    _, all_tokens = pipeline.g2p(text)
    parts = [part for part in pipeline.en_tokenize(put_right(all_tokens)) if part[1]]
    for n, (_, phonemes, tokens) in enumerate(parts):
        phonemes = phonemes[:510]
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
        audio, places, frames = sound_of(pipeline.model, phonemes, pack[len(phonemes) - 1], profile, [w for w in weights if w], rises if n == len(parts) - 1 else 0)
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
