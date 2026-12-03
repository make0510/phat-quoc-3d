"""Render the wooden fish in the main hall from a mono 44.1 kHz PCM strike."""
import sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, fftconvolve, resample_poly

rate, pcm = wavfile.read(sys.argv[1])
if rate != 44100 or pcm.ndim != 1:
    raise ValueError('Input must be mono 44.1 kHz PCM')
sr = 32000
dry = resample_poly(pcm[:int(.38*rate)].astype(float)/32768,320,441)
dry[-900:] *= np.linspace(1,0,900)
dry /= np.max(np.abs(dry))
t = np.arange(int(1.73*sr))/sr
stereo = []
for channel in range(2):
    rng = np.random.default_rng(1937+channel)
    impulse = np.zeros(len(t))
    for delay, level in [(17,.29),(33,.19),(48,.17),(69,.12),(93,.085),(134,.055)]:
        offset = (delay+channel*(2 if delay%2 else -3))/1000
        impulse[int(sr*offset)] += level
    # Denser, darker late reflections than the direct wooden attack.
    late = sosfilt(butter(2,2850,fs=sr,output='sos'),rng.standard_normal(len(t)))
    late *= (1-np.exp(-np.maximum(t-.029,0)*29))*np.exp(-t*4.15)
    impulse += late*.037
    impulse[0] = 1
    stereo.append(fftconvolve(dry,impulse))
out = np.stack(stereo,axis=1)
out *= .92/np.max(np.abs(out))
wavfile.write(sys.argv[2],sr,np.rint(out*32767).astype('<i2'))
