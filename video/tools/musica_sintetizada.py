# Base musical instrumental sintetizada (sin derechos de autor): pads cálidos + pulso suave, ~100 bpm.
# Uso: python musica_sintetizada.py <salida.wav> <segundos>
import sys, wave, numpy as np
out, total = sys.argv[1], float(sys.argv[2])
SR, BPM = 44100, 100
beat = 60 / BPM
n = int(SR * total)
t = np.arange(n) / SR
mix = np.zeros(n)
# Progresión I–vi–IV–V en Do (cada acorde 2 compases de 4 tiempos)
chords = [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 67]]
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
bar = 4 * beat
seg = 2 * bar
for i in range(int(total / seg) + 1):
    s0 = int(i * seg * SR); s1 = min(int((i + 1) * seg * SR), n)
    if s0 >= n: break
    tt = t[s0:s1] - t[s0]
    env = np.minimum(1, tt / 0.8) * np.minimum(1, (seg - tt) / 0.8)
    ch = chords[i % 4]
    for m in ch:  # pad: senos con leve detune
        for d in (-0.08, 0.08):
            mix[s0:s1] += 0.045 * env * np.sin(2 * np.pi * hz(m + d) * tt)
    # bajo
    mix[s0:s1] += 0.09 * env * np.sin(2 * np.pi * hz(ch[0] - 24) * tt)
    # arpegio suave en corcheas
    step = beat / 2
    for k in range(int(seg / step)):
        a0 = s0 + int(k * step * SR); a1 = min(a0 + int(step * SR), s1)
        if a0 >= s1: break
        ta = t[a0:a1] - t[a0]
        note = ch[[0, 2, 1, 3, 2, 1, 3, 2][k % 8]] + 12
        mix[a0:a1] += 0.035 * np.exp(-ta * 6) * np.sin(2 * np.pi * hz(note) * ta)
# pulso de percusión suave (kick + hat) que entra a los 4 compases
for k in range(int(total / beat)):
    p0 = int(k * beat * SR)
    if p0 >= n or k < 16: continue
    L = min(int(0.25 * SR), n - p0); tk = np.arange(L) / SR
    mix[p0:p0 + L] += 0.10 * np.exp(-tk * 18) * np.sin(2 * np.pi * (55 + 60 * np.exp(-tk * 30)) * tk)
    h0 = p0 + int(beat / 2 * SR)
    if h0 < n:
        H = min(int(0.05 * SR), n - h0)
        mix[h0:h0 + H] += 0.012 * np.exp(-np.arange(H) / SR * 80) * np.random.uniform(-1, 1, H)
# fundidos y normalización
fade = int(3 * SR)
mix[:fade] *= np.linspace(0, 1, fade); mix[-fade:] *= np.linspace(1, 0, fade)
mix = mix / np.max(np.abs(mix)) * 0.8
stereo = np.stack([mix, np.roll(mix, 220)], axis=1)
with wave.open(out, "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((stereo * 32767).astype(np.int16).tobytes())
print("ok", out)
