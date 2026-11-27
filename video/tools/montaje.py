# Arma el video final: slides + demo, narración sincronizada por segmento, música con ducking.
# Uso: python montaje.py <dir_video>   (usa slides_rec/, demo_rec/, voz/, duraciones.json, musica.mp3)
import json, os, subprocess, sys
sys.path.insert(0, os.path.dirname(__file__))
from rec import build_clip

V = sys.argv[1]
W = os.path.join(V, "trabajo"); os.makedirs(W, exist_ok=True)
DUR = json.load(open(os.path.join(V, "duraciones.json")))
SLIDES = ["s1_hook", "s2_necesidad", "s3_approach", "s4_beneficios", "s5_tecnologia", "s6_demo"]
DEMO = ["d1_mapa", "d2_hormigon", "d3_pdf", "d4_adulterado", "d5_registro", "d6_transporte", "d7_obra", "d8_fraude"]
FIN = ["s7_cierre"]
VOICE_DELAY = {"slide": 0.6, "demo": 0.35}
MAX_SPEED = 3.0


def ff(*args):
    subprocess.run(["ffmpeg", "-v", "error", "-y", *args], check=True)


def dur(path):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path]).decode())


def clips_from(recdir, names, kind):
    idx = json.load(open(os.path.join(V, recdir, "frames", "index.json")))
    frames = [tuple(f) for f in idx["frames"]]
    out = []
    for n in names:
        m = idx["marks"][n]
        raw = os.path.join(W, f"{n}_raw.mp4")
        build_clip(frames, m["t0"], m["t1"], raw)
        L = dur(raw)
        target = DUR[n] + VOICE_DELAY[kind] + 0.7
        clip = os.path.join(W, f"{n}.mp4")
        if kind == "demo" and L > target + 1.5:
            # Acelerar las esperas de confirmación para que el paso calce con su narración
            f = min(L / target, MAX_SPEED)
            ff("-i", raw, "-vf", f"setpts=PTS/{f:.4f},fps=30", "-c:v", "libx264", "-crf", "17", "-an", clip)
            print(f"{n}: {L:.1f}s → x{f:.2f}")
        else:
            os.replace(raw, clip)
        out.append((n, clip, kind))
    return out


def audio_for(n, length, kind):
    a = os.path.join(W, f"{n}.wav")
    delay = int(VOICE_DELAY[kind] * 1000)
    ff("-i", os.path.join(V, "voz", n, "voz.mp3"), "-af", f"adelay={delay}|{delay},apad", "-t", f"{length:.3f}",
       "-ar", "48000", "-ac", "2", a)
    return a


segs = clips_from("slides_rec", SLIDES, "slide") + clips_from("demo_rec", DEMO, "demo") + clips_from("slides_rec", FIN, "slide")

# Concatenar video y voz por segmento (misma duración exacta)
vlist, alist = os.path.join(W, "v.txt"), os.path.join(W, "a.txt")
with open(vlist, "w") as fv, open(alist, "w") as fa:
    for n, clip, kind in segs:
        L = dur(clip)
        fv.write(f"file '{clip}'\n")
        fa.write(f"file '{audio_for(n, L, kind)}'\n")
ff("-f", "concat", "-safe", "0", "-i", vlist, "-c", "copy", os.path.join(W, "video.mp4"))
ff("-f", "concat", "-safe", "0", "-i", alist, "-c:a", "pcm_s16le", os.path.join(W, "voz.wav"))
total = dur(os.path.join(W, "video.mp4"))

# Música bajo la voz (ducking) + fundidos
music = os.path.join(V, "musica.mp3")
out = os.path.join(V, "Veta_demo_Hackathon_Beauchef.mp4")
if os.path.exists(music):
    filt = (f"[1:a]aloop=loop=-1:size=2e9,atrim=0:{total:.2f},volume=0.22,afade=t=in:d=1.5,afade=t=out:st={total - 3:.2f}:d=3[m];"
            f"[2:a]asplit=2[v1][v2];[m][v1]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=400[md];"
            f"[md][v2]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-15:TP=-1.5:LRA=11[a]")
    ff("-i", os.path.join(W, "video.mp4"), "-i", music, "-i", os.path.join(W, "voz.wav"),
       "-filter_complex", filt + f";[0:v]fade=t=in:d=0.6,fade=t=out:st={total - 1.2:.2f}:d=1.2[v]",
       "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-crf", "18", "-preset", "slow", "-pix_fmt", "yuv420p",
       "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", out)
else:
    ff("-i", os.path.join(W, "video.mp4"), "-i", os.path.join(W, "voz.wav"),
       "-filter_complex", f"[1:a]loudnorm=I=-15:TP=-1.5[a];[0:v]fade=t=in:d=0.6,fade=t=out:st={total - 1.2:.2f}:d=1.2[v]",
       "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-crf", "18", "-preset", "slow", "-pix_fmt", "yuv420p",
       "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", out)
print(f"listo: {out} ({total:.1f}s)")
