from packages.speech.azure import enabled, assess
import os, time, asyncio
from collections import defaultdict, deque
from fastapi import FastAPI, HTTPException, WebSocket
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from packages.graph.tutor import Turn, tutor
from packages.rag.retrieve import ROOT, languages
from pydantic import ValidationError

app = FastAPI(docs_url=None, redoc_url=None)
origins = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,https://localhost").split(
    ","
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_methods=["GET", "POST"],
    allow_headers=["content-type", "x-audio-consent"],
)
buckets = defaultdict(deque)


@app.middleware("http")
async def limits(request, call_next):
    size = request.headers.get("content-length", "")
    if request.method == "POST" and (
        not size.isdigit()
        or int(size) > (360000 if request.url.path == "/api/assess" else 16384)
    ):
        from fastapi.responses import Response

        return Response(status_code=413)
    return await call_next(request)


@app.get("/api/health")
def health():
    return {
        "ok": True,
        "scoring": enabled(),
        "ai": bool(os.getenv("ANTHROPIC_API_KEY")),
    }


@app.get("/api/languages")
def registry():
    return list(languages.values())


async def run(t, ip):
    if (
        t.target not in languages
        or t.native not in languages
        or not t.text.strip()
        or any(len(x) > 420 for x in t.history)
    ):
        raise HTTPException(422, "Invalid turn")
    limit(ip)
    return (await tutor.ainvoke({"turn": t}))["result"]


def limit(ip):
    q = buckets[ip]
    now = time.monotonic()
    while q and q[0] < now - 60:
        q.popleft()
    if len(q) >= 30:
        raise HTTPException(429, "Pause for a minute")
    q.append(now)


from fastapi import Request


@app.post("/api/assess")
async def assess_clip(request: Request, scene: int):
    if not 0 <= scene < 6 or request.headers.get("x-audio-consent") != "yes":
        raise HTTPException(400, "Explicit consent required")
    limit(request.client.host)
    raw = await request.body()
    if len(raw) < 100 or raw[:4] != b"RIFF" or raw[8:12] != b"WAVE":
        raise HTTPException(422, "Invalid audio")
    return await assess(raw, languages["en-US"]["phrases"][scene])


@app.post("/api/turn")
async def turn(t: Turn, request: Request):
    return await run(t, request.client.host)


@app.websocket("/api/voice")
async def voice(ws: WebSocket):
    if ws.headers.get("origin") not in origins + [
        "https://" + ws.headers.get("host", "")
    ]:
        return await ws.close(code=1008)
    await ws.accept()
    try:
        raw = await asyncio.wait_for(ws.receive_text(), 20)
        if len(raw) > 16384:
            raise ValueError()
        await ws.send_json(await run(Turn.model_validate_json(raw), ws.client.host))
    except (ValueError, HTTPException, TimeoutError):
        return await ws.close(code=1008)
    await ws.close()


if (ROOT / "apps/web/dist").exists():
    app.mount("/", StaticFiles(directory=ROOT / "apps/web/dist", html=True))
