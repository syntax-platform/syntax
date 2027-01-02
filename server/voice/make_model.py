"""Cuts Kokoro into the three parts say.py needs, for onnxruntime, which takes far less memory than PyTorch. Once, where
PyTorch is (requirements-make.txt); what it writes needs neither PyTorch nor the network.

    python make_model.py model
"""
import json, os, sys, warnings

warnings.filterwarnings('ignore')
import numpy as np
import onnx
import torch
import torch.nn.functional as F
from huggingface_hub import hf_hub_download
from kokoro import custom_stft
from kokoro.model import KModel

KOKORO = dict(repo_id='hexgrad/Kokoro-82M', revision='f3ff3571791e39611d31c381e3a41a3af07b4987')


class SameSTFT(custom_stft.CustomSTFT):
    """Kokoro's own version for ONNX is near to what it does in PyTorch, and is heard to be another. This one is the same:
    a mirror at the edges, each pitch but the lowest and the highest counted twice, and the windows' own weight taken out."""

    def __init__(self, **sizes):
        super().__init__(**sizes, pad_mode='reflect')
        twice = torch.full((self.freq_bins, 1, 1), 2.0)
        twice[0] = twice[-1] = 1
        self.weight_backward_real *= twice
        self.weight_backward_imag *= twice
        # The lowest and the highest have no second half, and a rounding error there would turn them round.
        for weight in (self.weight_forward_imag, self.weight_backward_imag):
            weight[0] = weight[-1] = 0
        self.register_buffer('squared', (self.window ** 2)[None, None])

    def inverse(self, magnitude, phase, length=None):
        edge = self.n_fft // 2
        windows = F.conv_transpose1d(torch.ones_like(magnitude[:, :1]), self.squared, stride=self.hop_length)[..., edge:-edge]
        return super().inverse(magnitude, phase) / windows


class Lengths(torch.nn.Module):
    """What each sound is, and how many frames it takes."""

    def __init__(self, model):
        super().__init__()
        self.model = model

    def forward(self, ids, style):
        model, size = self.model, torch.full((1,), ids.shape[-1], dtype=torch.long)
        mask = torch.zeros_like(ids, dtype=torch.bool)
        hidden = model.bert_encoder(model.bert(ids, attention_mask=(~mask).int())).transpose(-1, -2)
        d = model.predictor.text_encoder(hidden, style[:, 128:], size, mask)
        x, _ = model.predictor.lstm(d)
        return d.transpose(-1, -2), model.text_encoder(ids, size, mask), torch.sigmoid(model.predictor.duration_proj(x)).sum(-1)[0]


class Melody(torch.nn.Module):
    """How high and how loud each half frame is."""

    def __init__(self, model):
        super().__init__()
        self.predictor = model.predictor

    def forward(self, d, style):
        return self.predictor.F0Ntrain(d, style[:, 128:])


class Sound(torch.nn.Module):
    def __init__(self, model):
        super().__init__()
        self.decoder = model.decoder

    def forward(self, sounds, pitch, loud, style):
        return self.decoder(sounds, pitch, loud, style[:, :128]).reshape(-1)


def kokoro():
    from kokoro import istftnet
    istftnet.CustomSTFT = SameSTFT
    file = lambda name: hf_hub_download(**KOKORO, filename=name)
    return KModel(KOKORO['repo_id'], config=file('config.json'), model=file('kokoro-v1_0.pth'), disable_complex=True).eval(), file


@torch.no_grad()
def make(into):
    os.makedirs(into, exist_ok=True)
    model, file = kokoro()
    ids, style, frames = torch.randint(1, 100, (1, 41)), torch.randn(1, 256) * 0.2, 90
    d, sounds, curve = torch.randn(1, 640, frames), torch.randn(1, 512, frames), torch.rand(1, 2 * frames) * 100
    for name, part, given, gives in [
        ('lengths', Lengths(model), {'ids': ids, 'style': style}, {'d': 2, 'sounds': 2, 'frames': 0}),
        ('melody', Melody(model), {'d': d, 'style': style}, {'pitch': 1, 'loud': 1}),
        ('sound', Sound(model), {'sounds': sounds, 'pitch': curve, 'loud': curve / 50, 'style': style}, {'audio': 0}),
    ]:
        any_length = {**{one: {value.dim() - 1: one} for one, value in given.items() if one != 'style'}, **{one: {axis: one} for one, axis in gives.items()}}
        path = f'{into}/{name}.onnx'
        torch.onnx.export(part.eval(), tuple(given.values()), path, input_names=list(given), output_names=list(gives), dynamic_axes=any_length, opset_version=17, dynamo=False)
        # The weights in a file of their own: onnxruntime then reads them where they are, and holds no second copy.
        if os.path.exists(f'{into}/{name}.data'):
            os.remove(f'{into}/{name}.data')
        onnx.save(onnx.load(path), path, save_as_external_data=True, location=f'{name}.data')
    with open(f'{into}/vocab.json', 'w') as out:
        json.dump(model.vocab, out)
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'profile.json')) as profile:
        voice = json.load(profile)['voice']
    np.save(f'{into}/{voice}.npy', torch.load(file(f'voices/{voice}.pt'), weights_only=True).squeeze(1).numpy())


if __name__ == '__main__':
    make(sys.argv[1])
