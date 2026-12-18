import React, { useRef, useState, useEffect } from "react";
async function pcm(blob: Blob) {
  const ctx = new AudioContext();
  try {
    const input = await ctx.decodeAudioData(await blob.arrayBuffer());
    const off = new OfflineAudioContext(
      1,
      Math.ceil(input.duration * 16000),
      16000,
    );
    const src = off.createBufferSource();
    src.buffer = input;
    src.connect(off.destination);
    src.start();
    const samples = (await off.startRendering()).getChannelData(0);
    const bytes = new DataView(new ArrayBuffer(44 + samples.length * 2));
    const str = (at: number, t: string) =>
      [...t].forEach((c, i) => bytes.setUint8(at + i, c.charCodeAt(0)));
    str(0, "RIFF");
    bytes.setUint32(4, 36 + samples.length * 2, true);
    str(8, "WAVEfmt ");
    bytes.setUint32(16, 16, true);
    bytes.setUint16(20, 1, true);
    bytes.setUint16(22, 1, true);
    bytes.setUint32(24, 16000, true);
    bytes.setUint32(28, 32000, true);
    bytes.setUint16(32, 2, true);
    bytes.setUint16(34, 16, true);
    str(36, "data");
    bytes.setUint32(40, samples.length * 2, true);
    samples.forEach((x, i) =>
      bytes.setInt16(44 + 2 * i, Math.max(-1, Math.min(1, x)) * 32767, true),
    );
    return bytes.buffer;
  } finally {
    await ctx.close();
  }
}
export function Compare({
  play,
  api,
  scene,
  canScore,
}: {
  play: (slow: boolean) => void;
  api: string;
  scene: number;
  canScore: boolean;
}) {
  const [recording, set] = useState(false),
    [url, save] = useState(""),
    [msg, note] = useState(""),
    [busy, wait] = useState(false),
    [scores, log] = useState<number[]>([]);
  const recorder = useRef<MediaRecorder | null>(null),
    data = useRef<Blob | null>(null),
    active = useRef(true),
    audio = useRef<HTMLAudioElement>(null);
  useEffect(
    () => () => {
      active.current = false;
      recorder.current?.stream.getTracks().forEach((t) => t.stop());
    },
    [],
  );
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  async function record() {
    if (recording) {
      recorder.current?.stop();
      return;
    }
    try {
      wait(true);
      note("");
      save("");
      data.current = null;
      window.speechSynthesis?.cancel();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!active.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      let r: MediaRecorder;
      try {
        r = new MediaRecorder(stream);
        recorder.current = r;
        r.start();
      } catch {
        stream.getTracks().forEach((t) => t.stop());
        throw Error();
      }
      set(true);
      const chunks: Blob[] = [];
      r.ondataavailable = (e) => chunks.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (!active.current) return;
        set(false);
        data.current = new Blob(chunks, { type: r.mimeType });
        save(URL.createObjectURL(data.current));
      };
      setTimeout(() => {
        if (r.state === "recording") r.stop();
      }, 10000);
    } catch {
      note(
        "Microphone unavailable. Check site permissions or use text practice.",
      );
    } finally {
      wait(false);
    }
  }
  async function score() {
    if (!data.current) return;
    wait(true);
    try {
      const res = await fetch(api + "/api/assess?scene=" + scene, {
        method: "POST",
        headers: { "Content-Type": "audio/wav", "X-Audio-Consent": "yes" },
        body: await pcm(data.current),
      });
      if (!res.ok) throw Error();
      const result = await res.json();
      if (result.uncertain) {
        note("Uncertain audio. Try again in a quiet place.");
        return;
      }
      if (typeof result.score === "number") log([...scores, result.score]);
      note(
        result.errors.length
          ? result.errors
              .map(
                (x: any) => x.word + " · practice /" + x.expected_sound + "/",
              )
              .join(" · ")
          : "No low-scoring sounds flagged.",
      );
    } catch {
      note("Could not assess this recording. Try again later.");
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <small>
        Record up to 10 seconds. Audio stays in memory until you leave this
        screen or record again.
      </small>
      <div className="row">
        {["Listen", "Slow"].map((x, i) => (
          <button
            key={x}
            disabled={recording || busy}
            onClick={() => {
              audio.current?.pause();
              play(!!i);
            }}
          >
            {x}
          </button>
        ))}
      </div>
      <button
        className={recording ? "record" : "primary"}
        disabled={busy}
        onClick={record}
      >
        {recording ? "Recording · Stop" : "Record my voice"}
      </button>
      {url && (
        <>
          <b>My voice</b>
          <audio
            style={{ width: "100%" }}
            ref={audio}
            src={url}
            controls
            onPlay={() => window.speechSynthesis?.cancel()}
          />
          {canScore && scores.length < 4 && (
            <button disabled={busy} onClick={score}>
              Send this clip to Azure for scoring
            </button>
          )}
        </>
      )}
      {scores.length > 0 && (
        <small>
          Scores · {scores.join(" → ")}
          {scores.length === 4 ? " · Take a break and move on." : ""}
        </small>
      )}
      <div role="status">{msg}</div>
    </>
  );
}
