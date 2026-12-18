import base64, json, os, re, httpx
from fastapi import HTTPException


def enabled():
    return bool(
        os.getenv("AZURE_SPEECH_KEY")
        and re.fullmatch("[a-z0-9]+", os.getenv("AZURE_SPEECH_REGION", ""))
    )


def analyze(payload):
    best = (payload.get("NBest") or [{}])[0]
    if payload.get("RecognitionStatus") != "Success" or best.get("Confidence", 0) < 0.7:
        return {"uncertain": True, "errors": []}
    errors = []
    for word in best.get("Words", []):
        for sound in word.get("Phonemes", []):
            score = sound.get("AccuracyScore", 100)
            if score < 65:
                errors.append(
                    dict(
                        word=word["Word"],
                        expected_sound=sound["Phoneme"],
                        heard_sound=None,
                        error_type="low phoneme accuracy",
                        severity=100 - score,
                    )
                )
    return dict(
        uncertain=not any(w.get("Phonemes") for w in best.get("Words", [])),
        score=best.get("PronScore"),
        errors=sorted(errors, key=lambda x: -x["severity"])[:2],
    )


async def assess(wav, phrase):
    if not enabled():
        raise HTTPException(503, "Scoring unavailable")
    cfg = dict(
        ReferenceText=phrase,
        GradingSystem="HundredMark",
        Granularity="Phoneme",
        Dimension="Comprehensive",
        EnableMiscue=True,
    )
    headers = {
        "Ocp-Apim-Subscription-Key": os.environ["AZURE_SPEECH_KEY"],
        "Content-Type": "audio/wav; codecs=audio/pcm; samplerate=16000",
        "Pronunciation-Assessment": base64.b64encode(json.dumps(cfg).encode()).decode(),
    }
    region = os.environ["AZURE_SPEECH_REGION"]
    try:
        async with httpx.AsyncClient(timeout=12) as client:
            res = await client.post(
                f"https://{region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=en-US&format=detailed",
                headers=headers,
                content=wav,
            )
            res.raise_for_status()
            return analyze(res.json())
    except (httpx.HTTPError, ValueError, KeyError, TypeError):
        raise HTTPException(502, "Assessment unavailable") from None
