# Grabación de alta calidad vía CDP screencast + armado de clips con ffmpeg.
import asyncio, base64, json, os, subprocess, time


class Recorder:
    def __init__(self, outdir):
        self.dir = outdir
        os.makedirs(outdir, exist_ok=True)
        self.frames = []  # (timestamp, path)
        self.marks = {}

    async def start(self, page):
        self.cdp = await page.context.new_cdp_session(page)
        self.cdp.on("Page.screencastFrame", lambda p: asyncio.ensure_future(self._frame(p)))
        await self.cdp.send("Page.startScreencast", {"format": "jpeg", "quality": 92, "maxWidth": 1920, "maxHeight": 1080, "everyNthFrame": 1})

    async def _frame(self, p):
        ts = p["metadata"]["timestamp"]
        path = os.path.join(self.dir, f"f{len(self.frames):06d}.jpg")
        with open(path, "wb") as f:
            f.write(base64.b64decode(p["data"]))
        self.frames.append((ts, path))
        try:
            await self.cdp.send("Page.screencastFrameAck", {"sessionId": p["sessionId"]})
        except Exception:
            pass

    async def stop(self):
        await self.cdp.send("Page.stopScreencast")
        await asyncio.sleep(0.3)
        json.dump({"frames": self.frames, "marks": self.marks}, open(os.path.join(self.dir, "index.json"), "w"))

    def mark(self, name, kind):
        self.marks.setdefault(name, {})[kind] = time.time()


def build_clip(frames, t0, t1, out, fps=30):
    """Clip [t0, t1] a partir de los cuadros (cada cuadro dura hasta el siguiente)."""
    frames = sorted(frames)
    before = [f for f in frames if f[0] <= t0]
    inside = [f for f in frames if t0 < f[0] < t1]
    seq = ([(t0, before[-1][1])] if before else []) + inside
    if not seq:
        raise RuntimeError("sin cuadros")
    lst = out + ".txt"
    with open(lst, "w") as f:
        for i, (ts, path) in enumerate(seq):
            nxt = seq[i + 1][0] if i + 1 < len(seq) else t1
            f.write(f"file '{path}'\nduration {max(nxt - ts, 0.001):.4f}\n")
        f.write(f"file '{seq[-1][1]}'\n")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst,
                    "-vf", f"fps={fps},scale=1920:1080:flags=lanczos,format=yuv420p",
                    "-c:v", "libx264", "-crf", "17", "-preset", "medium", "-t", f"{t1 - t0:.3f}", out], check=True)
    os.remove(lst)
