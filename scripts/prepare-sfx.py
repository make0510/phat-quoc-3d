"""Prepare owned ElevenLabs recordings for low-latency game playback (stdlib only).
First decode .data/audio-originals/*.mp3 to PCM WAV with macOS afconvert.
Keeps the originals; selects the first foley event, removes silence and fades edges.
"""
import array
import math
from pathlib import Path
import wave

for name, duration in {"stone": .72, "wood": .64, "step": .31, "bell": 1.0}.items():
    with wave.open(str(Path('.data/audio-originals') / f'{name}.wav')) as src:
        rate, channels = src.getframerate(), src.getnchannels()
        assert src.getsampwidth() == 2
        pcm = array.array('h', src.readframes(src.getnframes()))
    mono = [sum(pcm[i:i+channels])/channels/32768 for i in range(0, len(pcm), channels)]
    hop = rate // 100
    rms = [math.sqrt(sum(v*v for v in mono[i:i+hop])/max(1, len(mono[i:i+hop]))) for i in range(0,len(mono),hop)]
    onset = next((i*hop for i,v in enumerate(rms) if v > max(rms)*.15), 0)
    start = max(0, onset-int(.01*rate))
    clip = mono[start:start+int(duration*rate)]
    for i in range(len(clip)):
        clip[i] *= min(1, i/(rate*.003), (len(clip)-1-i)/(rate*.035))
    if name == 'bell':
        dry = clip[:]
        clip += [0.0]*int(.7*rate)
        for delay, gain in [(.17,.35),(.31,.2),(.47,.12),(.65,.07)]:
            for i,v in enumerate(dry):
                clip[i+int(delay*rate)] += v*gain
    peak = max(abs(v) for v in clip) or 1
    result = array.array('h', (int(v/peak*.6*32767) for v in clip))
    target = Path('client/public/audio')/f'{name}.wav'
    with wave.open(str(target), 'wb') as out:
        out.setnchannels(1); out.setsampwidth(2); out.setframerate(rate); out.writeframes(result.tobytes())
    print(name, f'{len(clip)/rate:.2f}s', f'onset trimmed {start/rate:.2f}s')
