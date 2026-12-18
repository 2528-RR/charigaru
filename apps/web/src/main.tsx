import { Compare } from "./Compare";
import { Capacitor } from "@capacitor/core";
import { SpeechRecognition } from "@capacitor-community/speech-recognition";
import { TextToSpeech } from "@capacitor-community/text-to-speech";
import { QRCodeSVG } from "qrcode.react";
const nativeApp = Capacitor.isNativePlatform();
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Bot,
  Flame,
  ChevronDown,
  ChevronRight,
  House,
  ChartColumn,
  Settings,
  Coffee,
  Plane,
  Briefcase,
  ShoppingBag,
  MessagesSquare,
  Shield,
  Mic,
  Square,
  Send,
  Volume2,
} from "lucide-react";
import languages from "../../../packages/languages/registry.json";
import pairs from "../../../content/pairs.json";
import waves from "./waves.svg?raw";
import robot from "./mascot.svg?raw";
import "./style.css";

const API = import.meta.env.VITE_API_URL || "";
const scenes = [
  "At the café",
  "At the airport",
  "Job interview",
  "Shopping",
  "Small talk",
  "Travel emergency",
];
const symbols = [Coffee, Plane, Briefcase, ShoppingBag, MessagesSquare, Shield];
const palettes = {
  Ocean: ["#1f6fe0", "#4a90f0", "#8dbbf7", "#d6e6fb", "#1253b9"],
  Sunset: ["#d34741", "#fd8052", "#ffb38e", "#ffe5d5", "#952c24"],
  Mint: ["#007567", "#29a897", "#89dfcf", "#d7fff4", "#005e51"],
  Lavender: ["#7042b9", "#996adf", "#c5adfa", "#ebe3ff", "#55319c"],
  Midnight: ["#19274c", "#394f87", "#6376a3", "#d9e1ff", "#172852"],
};
const initial = {
  target: "es-ES",
  native: "en-US",
  level: "Beginner",
  theme: "Ocean",
  accent: "",
  tint: "#1f6fe0",
  quiet: false,
  mode: "Light",
  font: 16,
  voices: {} as Record<
    string,
    {
      speed: number;
      pitch: number;
      volume: number;
      slow: boolean;
      name: string;
    }
  >,
  days: [] as string[],
  learned: [] as string[],
  review: [] as string[],
  count: 0,
  romanize: true,
  schedule: {} as Record<string, { due: number; interval: number }>,
};
function load() {
  try {
    return {
      ...initial,
      ...JSON.parse(localStorage.charigaru || "{}"),
    } as typeof initial;
  } catch {
    return initial;
  }
}
function day(d: Date) {
  return d.toLocaleDateString("sv-SE");
}
function streak(days: string[]) {
  let d = new Date(),
    n = 0;
  if (!days.includes(day(d))) d.setDate(d.getDate() - 1);
  while (days.includes(day(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
function contrast(hex: string) {
  let [r, g, b] = hex
    .slice(1)
    .match(/../g)!
    .map((x) => parseInt(x, 16) / 255)
    .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b <= 0.183;
}
const synth = window.speechSynthesis;
const Recognition =
  nativeApp ||
  (window as any).SpeechRecognition ||
  (window as any).webkitSpeechRecognition;
const normal = (s: string) =>
  s
    .toLowerCase()
    .normalize()
    .replace(/[\s\p{P}]/gu, "");
function App() {
  const [scoring, enable] = useState(false);
  const [p, set] = useState(load),
    [page, show] = useState("Home"),
    [scene, choose] = useState(0),
    [status, state] = useState("idle"),
    [msg, note] = useState(""),
    [voices, catalog] = useState<SpeechSynthesisVoice[]>([]),
    [ai, available] = useState(false),
    [chat, toggle] = useState(false),
    [input, type] = useState(""),
    [history, log] = useState<string[]>([]),
    [feedback, tell] = useState(""),
    [tries, retry] = useState(0),
    [search, filter] = useState(""),
    [field, pick] = useState<"target" | "native">("target"),
    [back, returnTo] = useState("Home"),
    [done, finish] = useState(false),
    [online, connect] = useState(navigator.onLine),
    [words, learn] = useState<string[]>([]);
  const rec = useRef<any>(null),
    generation = useRef(0),
    sound = useRef(0);
  const lang = languages.find((x) => x.locale === p.target)!,
    phrase = lang.phrases[scene],
    id = p.target + ":" + scene,
    Icon = symbols[scene];
  const v = p.voices[p.target] || {
    speed: 1,
    pitch: 1,
    volume: 1,
    slow: false,
    name: "",
  };
  const matches = voices.filter(
    (x) => x.lang.replace("_", "-").toLowerCase() === p.target.toLowerCase(),
  );
  const tip = (pairs as Record<string, string>)[
    p.native.slice(0, 2) + "-" + lang.iso
  ];
  function update(x: Partial<typeof p>) {
    set((old) => ({ ...old, ...x }));
  }
  function voice(x: Partial<typeof v>) {
    update({ voices: { ...p.voices, [p.target]: { ...v, ...x } } });
  }
  useEffect(() => {
    try {
      localStorage.charigaru = JSON.stringify(p);
    } catch {
      note("Storage unavailable. Changes last until reload.");
    }
    let root = document.documentElement;
    root.className = [
      p.quiet ? "quiet" : "",
      p.mode === "Dark" ||
      (p.mode === "System" && matchMedia("(prefers-color-scheme:dark)").matches)
        ? "dark"
        : "",
    ].join(" ");
    document.body.style.fontSize = p.font + "px";
    let palette = palettes[p.theme as keyof typeof palettes];
    ["royal", "bright", "sky", "pale", "accent"].forEach((k, i) =>
      root.style.setProperty(
        "--" + k,
        p.accent && [0, 4].includes(i) ? p.accent : palette[i],
      ),
    );
    root.style.setProperty("--tint", p.tint);
  }, [p]);
  useEffect(() => {
    let read = () =>
      nativeApp
        ? TextToSpeech.getSupportedVoices()
            .then((r) => catalog(r.voices))
            .catch(() => catalog([]))
        : catalog(synth?.getVoices() || []);
    read();
    synth?.addEventListener("voiceschanged", read);
    function check() {
      connect(navigator.onLine);
      fetch(API + "/api/health", { cache: "no-store" })
        .then((x) => x.json())
        .then((x) => {
          available(x.ai);
          enable(x.scoring);
        })
        .catch(() => available(false));
    }
    check();
    window.addEventListener("online", check);
    window.addEventListener("offline", check);
    return () => {
      synth?.removeEventListener("voiceschanged", read);
      window.removeEventListener("online", check);
      window.removeEventListener("offline", check);
    };
  }, []);
  function stop() {
    sound.current++;
    synth?.cancel();
    if (nativeApp) {
      void TextToSpeech.stop().catch(() => {});
      void SpeechRecognition.stop().catch(() => {});
    }
    if (rec.current) {
      rec.current.onend = null;
      rec.current.abort();
      rec.current = null;
    }
    state("idle");
  }
  function go(n: string) {
    generation.current++;
    stop();
    show(n);
    note("");
    filter("");
    window.scrollTo(0, 0);
    document.querySelector("main")?.focus({ preventScroll: true });
  }
  function picker(f: "target" | "native") {
    pick(f);
    returnTo(page === "Languages" ? "Settings" : page);
    go("Languages");
  }
  function play(text: string, slow = false) {
    if (rec.current) return;
    stop();
    let token = sound.current;
    let selected = matches.find((x) => x.name === v.name) || matches[0];
    if (!selected) {
      note(
        "No " + p.target + " voice is available here. Follow the text instead.",
      );
      return;
    }
    if (nativeApp) {
      state("speaking");
      TextToSpeech.speak({
        text,
        lang: p.target,
        rate: slow ? 0.6 : v.slow ? 0.75 : v.speed,
        pitch: v.pitch,
        volume: v.volume,
        voice: voices.indexOf(selected),
      })
        .catch(() => note("Device playback unavailable."))
        .finally(() => {
          if (token === sound.current) state("idle");
        });
      return;
    }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = p.target;
    u.voice = selected;
    u.rate = slow ? 0.6 : v.slow ? 0.75 : v.speed;
    u.pitch = v.pitch;
    u.volume = v.volume;
    u.onstart = () => {
      if (sound.current === token) state("speaking");
    };
    u.onend = () => {
      if (sound.current === token) state("idle");
    };
    u.onerror = () => {
      if (sound.current === token) {
        state("idle");
        note("Playback unavailable. Follow the text instead.");
      }
    };
    synth.speak(u);
  }
  function start() {
    log([]);
    tell("");
    learn([]);
    type("");
    retry(0);
    finish(false);
    toggle(false);
    go("Start");
  }
  async function listen() {
    if (nativeApp) {
      const token = generation.current;
      if (status === "listening") {
        await SpeechRecognition.stop().catch(() => {});
        state("idle");
        return;
      }
      state("listening");
      try {
        const permission = await SpeechRecognition.requestPermissions();
        if (token !== generation.current) return;
        if (permission.speechRecognition !== "granted") throw Error();
        const result = await SpeechRecognition.start({
          language: p.target,
          popup: true,
          maxResults: 1,
        });
        if (token === generation.current)
          type(result.matches?.[0]?.slice(0, 400) || "");
      } catch {
        if (token === generation.current)
          note(
            "Speech unavailable. Check microphone permissions or type instead.",
          );
      } finally {
        if (token === generation.current) state("idle");
      }
      return;
    }
    if (rec.current) {
      rec.current.stop();
      return;
    }
    if (!Recognition || !online) {
      note(
        "Voice needs an internet connection and a compatible browser. Type instead.",
      );
      return;
    }
    stop();
    note("");
    const r = new Recognition();
    rec.current = r;
    r.lang = p.target;
    r.continuous = true;
    r.interimResults = false;
    let text = "",
      failed = false;
    r.onresult = (e: any) => {
      text = Array.from(e.results, (x: any) => x[0].transcript).join(" ");
    };
    r.onerror = () => {
      failed = true;
      note("No clear audio. Check microphone access or type your answer.");
    };
    r.onend = () => {
      rec.current = null;
      state("idle");
      if (!failed && text.trim()) type(text.slice(0, 400));
      else if (!failed) note("Nothing heard yet. Try again or type.");
    };
    try {
      r.start();
      state("listening");
    } catch {
      rec.current = null;
      note("Microphone unavailable. Type instead.");
    }
  }
  async function send() {
    const text = input.trim();
    if (!text || rec.current || status === "thinking") return;
    stop();
    note("");
    state("thinking");
    const token = generation.current;
    let result: any = {};
    try {
      if (!online) throw Error();
      const response = await fetch(API + "/api/turn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          native: p.native,
          target: p.target,
          level: p.level,
          scenario: scene,
          history: history.slice(-6),
          retries: tries,
          ai: chat,
        }),
        signal: AbortSignal.timeout(chat ? 20000 : 4200),
      });
      if (!response.ok) throw Error();
      result = await response.json();
    } catch {
      if (token !== generation.current) return;
      if (chat) {
        state("idle");
        note("Tutor unavailable. Switch to phrase practice or retry.");
        return;
      }
    }
    if (token !== generation.current) return;
    state("idle");
    if (chat && result.mode !== "ai") {
      note("AI unavailable. Your answer is still here. Try phrase practice.");
      return;
    }
    type("");
    const good = result.match ?? normal(phrase) === normal(text);
    const end = !chat && (good || tries >= 3);
    finish(end);
    log([...history, text, result.reply || phrase]);
    if (chat) {
      learn([...new Set([...words, ...result.new_words])]);
      tell(result.corrections.join(" "));
    } else if (good) {
      tell("Text matches! Try it again tomorrow.");
      state("celebrating");
    } else {
      retry(tries + 1);
      state(end ? "encouraging" : "coaching");
      let diff = result.differences?.[0];
      tell(
        (end
          ? "Good effort. Let’s return to this later."
          : "Compare the wording. " +
            (diff
              ? "Expected “" +
                (diff.expected || "—") +
                "”, received “" +
                (diff.heard || "—") +
                "”. "
              : "") +
            "Retry " +
            (tries + 1) +
            " of 3.") + " This checks text only.",
      );
    }
    update({
      days: [...new Set([...p.days, day(new Date())])],
      count: p.count + 1,
      schedule: chat
        ? p.schedule
        : {
            ...p.schedule,
            [id]: {
              interval: good
                ? Math.min(30, 2 * (p.schedule[id]?.interval || 0.5))
                : 0,
              due:
                Date.now() +
                (good
                  ? Math.min(30, 2 * (p.schedule[id]?.interval || 0.5)) *
                    86400000
                  : 0),
            },
          },
      learned: !chat && good ? [...new Set([...p.learned, id])] : p.learned,
      review: chat
        ? p.review
        : good
          ? p.review.filter((x) => x !== id)
          : [...new Set([...p.review, id])],
    });
    if (matches.length) play(result.reply || phrase, !chat && !good);
  }
  function bot(size = "mini", s = status) {
    return (
      <div
        className={size}
        dangerouslySetInnerHTML={{
          __html: robot.replace("<svg", '<svg class="' + s + '"'),
        }}
      />
    );
  }
  function link(label: string, dest: string) {
    return (
      <button onClick={() => go(dest)}>
        {label}
        <ChevronRight />
      </button>
    );
  }
  function mic(action: () => void) {
    return (
      <button
        className={"mic " + (status === "listening" ? "record" : "")}
        aria-label={
          status === "listening" ? "Stop listening" : "Start speaking"
        }
        disabled={status === "thinking"}
        onClick={action}
      >
        {status === "listening" ? <Square /> : <Mic />}
      </button>
    );
  }
  function card(title: string, children: React.ReactNode) {
    return (
      <section className="glass stack">
        <h2>{title}</h2>
        {children}
      </section>
    );
  }
  const disabled = status === "thinking" || status === "listening";
  function review(key: string) {
    let [code, n] = key.split(":"),
      l = languages.find((x) => x.locale === code);
    return (
      l && (
        <button
          key={key}
          onClick={() => {
            update({ target: code });
            choose(+n);
            start();
          }}
        >
          <bdi lang={code}>{l.phrases[+n]}</bdi>
          <ChevronRight />
        </button>
      )
    );
  }
  const due = [
    ...new Set([
      ...p.review,
      ...Object.keys(p.schedule).filter((k) => p.schedule[k].due <= Date.now()),
    ]),
  ];
  const translation = languages.find((l) => l.locale === p.native);
  const sample = (
    <div className="bubble">
      <small>
        {scenes[scene]} · {p.target}
      </small>
      <b dir={lang.dir} lang={p.target}>
        {phrase}
      </b>
      {lang.readings && (
        <label>
          <input
            type="checkbox"
            checked={p.romanize}
            onChange={(e) => update({ romanize: e.target.checked })}
          />{" "}
          {lang.romanization}
        </label>
      )}
      {lang.readings && p.romanize && <small>{lang.readings[scene]}</small>}
      {p.native !== p.target && p.level !== "Advanced" && (
        <small dir="auto">{translation?.phrases[scene]}</small>
      )}
      <div className="row">
        <button disabled={disabled} onClick={() => play(phrase)}>
          <Volume2 /> Listen
        </button>
        <button disabled={disabled} onClick={() => play(phrase, true)}>
          Slow
        </button>
      </div>
      {!matches.length && <small>No matching device voice. Text only.</small>}
    </div>
  );
  let body;
  switch (page) {
    case "Home":
      body = (
        <>
          <h1>
            {(
              {
                es: "¡Hola!",
                fr: "Bonjour !",
                de: "Hallo!",
                it: "Ciao!",
                hi: "नमस्ते!",
                ja: "こんにちは！",
                ar: "مرحبًا!",
                zh: "你好！",
                pt: "Olá!",
                ko: "안녕하세요!",
                ru: "Привет!",
              } as Record<string, string>
            )[lang.iso] || "Hello!"}
          </h1>
          <p>Ready to practice your {lang.name}?</p>
          {bot("hero")}
          <section className="glass panel">
            <button className="scenario" onClick={() => go("Scenarios")}>
              <div className="cup">
                <Icon />
              </div>
              <span>
                <span className="kicker">Today’s role-play</span>
                <b>{scenes[scene]}</b>
                <small>
                  {p.level} · {lang.locale}
                </small>
              </span>
              <ChevronRight />
            </button>
            {mic(start)}Tap to practice
          </section>
        </>
      );
      break;
    case "Scenarios":
      body = card(
        "Choose a role-play",
        scenes.map((name, i) => (
          <button
            key={name}
            onClick={() => {
              choose(i);
              go("Home");
            }}
          >
            {name}
            <ChevronRight />
          </button>
        )),
      );
      break;
    case "Languages":
      body = card(
        field === "target" ? "I’m learning" : "I speak",
        <>
          <small>
            Tier 3 · Beta across this catalog. Speech varies by device. Text
            comparison only.
          </small>
          <input
            placeholder="Find a language"
            aria-label="Find a language"
            value={search}
            onChange={(e) => filter(e.target.value)}
          />
          {languages
            .filter((l) =>
              (l.name + l.local + l.locale)
                .toLowerCase()
                .includes(search.toLowerCase()),
            )
            .map((l) => (
              <button
                key={l.locale}
                onClick={() => {
                  update({ [field]: l.locale });
                  go(back);
                }}
              >
                <span>
                  {l.name} · <bdi>{l.local}</bdi>
                </span>
                <small>{l.locale} · Beta</small>
              </button>
            ))}
          {link("Back", back)}
        </>,
      );
      break;
    case "Compare":
      body = card(
        "Compare voices",
        <>
          {bot()}
          <b lang={p.target} dir={lang.dir}>
            {phrase}
          </b>
          <Compare
            api={API}
            scene={scene}
            canScore={scoring && p.target === "en-US"}
            play={(slow) => play(phrase, slow)}
          />
          {link("Back", "Start")}
        </>,
      );
      break;
    case "Start":
      body = card(
        scenes[scene],
        <>
          {sample}
          <small>
            Practice the line above. Your browser may send audio to its speech
            service. Review the transcript before sending. Online answers go to
            the tutor server. AI mode also shares recent dialogue with
            Anthropic. Audio and conversations aren’t saved by this app.
          </small>
          <small>
            Practice dates, totals and phrase IDs stay on this device. Clear
            them in Settings.
          </small>
          {ai && online ? (
            <label>
              <input
                type="checkbox"
                checked={chat}
                onChange={(e) => toggle(e.target.checked)}
              />{" "}
              AI conversation
            </label>
          ) : (
            <small>Guided phrase practice · AI conversation unavailable</small>
          )}
          <button
            className="primary"
            disabled={!Recognition || !online}
            onClick={() => {
              go("Practice");
              listen();
            }}
          >
            {Recognition && online
              ? "Use microphone"
              : "Voice unavailable here"}
          </button>
          <button onClick={() => go("Practice")}>Type instead</button>
          {!nativeApp &&
            typeof MediaRecorder !== "undefined" &&
            link("Compare voices", "Compare")}
        </>,
      );
      break;
    case "Practice":
      body = card(
        chat ? "AI conversation" : "Repeat the phrase",
        <>
          {bot()}
          {!chat || !history.length ? sample : null}
          {history.slice(-4).map((line, i) => (
            <div
              key={i}
              dir="auto"
              className={i % 2 ? "bubble" : "bubble mine"}
            >
              {line}
              {i % 2 === 1 && chat && (
                <button disabled={disabled} onClick={() => play(line)}>
                  Listen
                </button>
              )}
            </div>
          ))}
          <div aria-live="polite">{feedback}</div>
          {!chat && tries > 0 && tip && (
            <small>General practice tip · {tip}</small>
          )}
          {!done && (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  send();
                }}
              >
                <input
                  aria-label="Answer"
                  placeholder="Type or review your answer"
                  dir="auto"
                  maxLength={400}
                  disabled={disabled}
                  value={input}
                  onChange={(e) => type(e.target.value)}
                />
                <button
                  aria-label="Send answer"
                  disabled={disabled || !input.trim()}
                >
                  <Send />
                </button>
              </form>
              <div className="center">
                {mic(listen)}
                {status === "listening"
                  ? "Listening · Tap to stop"
                  : status === "thinking"
                    ? "Thinking…"
                    : "Tap to speak"}
              </div>
            </>
          )}
          {chat && <button onClick={start}>Switch to phrase practice</button>}
          <button className="primary" onClick={() => go("Recap")}>
            Finish lesson
          </button>
        </>,
      );
      break;
    case "Recap":
      body = card(
        "Session recap",
        <>
          {bot("mini", history.length ? "celebrating" : "encouraging")}
          <b>
            {history.length / 2} answers · {lang.name}
          </b>
          <div className="bubble">
            {feedback || "Keep practicing at your own pace."}
          </div>
          {words.length > 0 && <p>New words · {words.join(", ")}</p>}
          <small>Next practice</small>
          {review(
            p.review.includes(id) ? id : p.target + ":" + ((scene + 1) % 6),
          )}
          {link("See progress", "Progress")}
        </>,
      );
      break;
    case "Progress":
      body = card(
        "Your progress",
        <>
          <b>
            {streak(p.days)} day streak · {p.count} answers
          </b>
          <p>
            {p.learned.filter((x) => x.startsWith(p.target + ":")).length} of 6
            phrases matched in {p.target}
          </p>
          <progress
            max="6"
            value={p.learned.filter((x) => x.startsWith(p.target + ":")).length}
          />
          <b>Review next</b>
          {due.length ? due.map(review) : <small>No pending phrases.</small>}
          <b>Matched phrases</b>
          {p.learned.map(review)}
          {link("Pick a lesson", "Scenarios")}
        </>,
      );
      break;
    case "Settings":
      body = card(
        "Settings",
        <>
          {bot()}
          <button onClick={() => picker("native")}>
            I speak · {p.native}
            <ChevronRight />
          </button>
          <button onClick={() => picker("target")}>
            I’m learning · {p.target}
            <ChevronRight />
          </button>
          <label>
            Level
            <select
              value={p.level}
              onChange={(e) => update({ level: e.target.value })}
            >
              {["Beginner", "Intermediate", "Advanced"].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          {link("Voice & speed", "Voice")}
          {link("Colors & motion", "Appearance")}
          {link("Privacy & local data", "Data")}
          {link("Install Charigaru", "Install")}
        </>,
      );
      break;
    case "Voice":
      body = card(
        "Voice · " + p.target,
        <>
          {bot()}
          <label>
            Device voice
            <select
              value={v.name}
              onChange={(e) => voice({ name: e.target.value })}
            >
              <option value="">First matching voice</option>
              {matches.map((x) => (
                <option key={x.voiceURI}>{x.name}</option>
              ))}
            </select>
          </label>
          {(["speed", "pitch", "volume"] as const).map((k) => (
            <label key={k}>
              {k} · {v[k]}
              <input
                type="range"
                min={k === "volume" ? 0 : 0.5}
                max={k === "volume" ? 1 : 1.5}
                step=".1"
                value={v[k]}
                onChange={(e) => voice({ [k]: +e.target.value })}
              />
            </label>
          ))}
          <label>
            <input
              type="checkbox"
              checked={v.slow}
              onChange={(e) => voice({ slow: e.target.checked })}
            />{" "}
            Slow teacher mode
          </label>
          {sample}
          {link("Done", "Settings")}
        </>,
      );
      break;
    case "Appearance":
      body = card(
        "Colors & motion",
        <>
          {bot()}
          <b>{p.theme}</b>
          <div className="row">
            {Object.entries(palettes).map(([n, a]) => (
              <button
                key={n}
                title={n}
                aria-label={n}
                className={"swatch " + (p.theme === n ? "selected" : "")}
                style={{ background: a[0] }}
                onClick={() => {
                  update({ theme: n, accent: "" });
                  note("");
                }}
              />
            ))}
          </div>
          <label>
            Accent
            <input
              type="color"
              value={p.accent || palettes[p.theme as keyof typeof palettes][4]}
              onChange={(e) => {
                if (contrast(e.target.value)) {
                  note("");
                  update({ accent: e.target.value });
                } else note("Choose a darker accent for white text.");
              }}
            />
          </label>
          <label>
            Robot tint
            <input
              type="color"
              value={p.tint}
              onChange={(e) => update({ tint: e.target.value })}
            />
          </label>
          <label>
            Background
            <select
              value={p.mode}
              onChange={(e) => update({ mode: e.target.value })}
            >
              {["Light", "Dark", "System"].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            Text size
            <input
              type="range"
              min="16"
              max="22"
              value={p.font}
              onChange={(e) => update({ font: +e.target.value })}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={p.quiet}
              onChange={(e) => update({ quiet: e.target.checked })}
            />{" "}
            Reduce motion
          </label>
          {link("Done", "Settings")}
        </>,
      );
      break;
    case "Install":
      body = card(
        "Install Charigaru",
        <>
          <div className="center">
            <QRCodeSVG value="https://charigaru-zjr8.onrender.com" size={168} />
          </div>
          <p>
            Open the web app in Chrome on Android. From the browser menu choose
            Install app or Add to Home screen.
          </p>
          <small>
            The QR code opens the web app. A signed Android release is not
            available yet.
          </small>
          <a href="https://github.com/2528-RR/charigaru/actions">
            Android testing builds on GitHub
          </a>
          {link("Back", "Settings")}
        </>,
      );
      break;
    case "Data":
      body = card(
        "Your data",
        <>
          <p>
            This device stores your preferences, practice dates, totals and
            phrase IDs. Closing or reloading clears the conversation. Browser
            speech services may process audio remotely.
          </p>
          <a
            download="charigaru.json"
            href={
              "data:application/json;charset=utf-8," +
              encodeURIComponent(JSON.stringify(p))
            }
          >
            Export settings and progress
          </a>
          <button
            onClick={() => {
              if (confirm("Clear all local Charigaru data?")) {
                localStorage.removeItem("charigaru");
                location.reload();
              }
            }}
          >
            Clear local data
          </button>
          {link("Back", "Settings")}
        </>,
      );
  }
  return (
    <>
      <div id="bg" dangerouslySetInnerHTML={{ __html: waves }} />
      <header>
        <div className="brand">
          <i>
            <Bot />
          </i>
          Charigaru
        </div>
        <div className="row">
          <span className="badge">
            <Flame />
            {streak(p.days)}
          </span>
          <button
            disabled={page === "Practice"}
            onClick={() => picker("target")}
          >
            {lang.name}
            <ChevronDown />
          </button>
        </div>
      </header>
      <main tabIndex={-1}>
        {!online && (
          <div className="bubble">
            Offline · Type to practice. Voice needs internet.
          </div>
        )}
        {body}
        {msg && (
          <div className="bubble" role="status">
            {msg}
          </div>
        )}
        <nav>
          {[House, ChartColumn, Settings].map((I, i) => {
            let n = ["Home", "Progress", "Settings"][i];
            return (
              <button
                key={n}
                className={page === n ? "active" : ""}
                onClick={() => go(n)}
              >
                <I />
                {n}
              </button>
            );
          })}
        </nav>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
