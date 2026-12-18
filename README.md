# Charigaru

[Open the beta](https://charigaru-zjr8.onrender.com) · [Android CI](https://github.com/2528-RR/charigaru/actions/workflows/android.yml)

Select a locale and scenario. Use the mic or type the displayed line. Review the transcript before sending it. Progress → Review next schedules mismatches immediately and doubles intervals for matches from one day up to 30 days. Open Settings to change the native translation, level, exact device voice, appearance or local data. Install from the browser menu after a successful first visit.

### What ships

- 12 languages, 16 locale entries, 6 guided phrases each. All are beta. Speech recognition and exact locale voices depend on device support. Text comparison ignores whitespace, case and punctuation. It cannot identify pronunciation or tone. Voice comparison records a temporary clip on supported browsers.
- React and TypeScript PWA with a layered SVG robot. Capacitor Android wrapper uses native recognition and speech synthesis. Offline phrase practice runs locally. The UI is English. Non-Latin sample lines have optional reading guides.
- FastAPI serves static assets and JSON routes. POST /api/turn and WebSocket /api/voice accept completed text turns. The web UI uses HTTP. The socket is a one-turn text interface, without streamed audio.
- LangGraph routes feedback and retries. Context lookup uses curated scenario notes for Spanish, English and French and general pair tips for Hindi → English, Japanese → English and English → Mandarin. This is keyed retrieval. Add locales and the six phrases in packages/languages/registry.json. Add a matching content directory when curriculum is true.
- Optional LangChain structured Anthropic replies and US English Azure clip assessment. No cloud credentials are needed for guided practice. No human validation, accuracy or latency claims. The 96 example tests check software behavior only.

### Local setup

Use Node 24 and Python 3.13. In PowerShell from the repository root run

    python -m venv .venv
    ./.venv/Scripts/python -m pip install -r requirements.txt
    npm ci
    npm run build
    ./.venv/Scripts/python -m unittest discover -s evals
    ./.venv/Scripts/python -m uvicorn apps.api.main:app --port 8000 --ws-max-size 16384

Open http://localhost:8000 or run npm run dev separately for hot reload. For containers run docker build -t charigaru . then docker run --rm -p 8000:8000 charigaru.

### Operations and privacy

Render builds the root Dockerfile from main, runs API tests in the image and checks /api/health. Check the deployment logs and health flags after changes. Roll back with a revert commit and push. Free instances can take time to wake up. Only use HTTPS for hosted microphone use.

Keep provider keys in server environment variables. See .env.example for names. The app does not load .env automatically. Set ANTHROPIC_MODEL to an available model in your account. The requested default is unverified. Before enabling paid APIs on a public endpoint, implement authenticated quotas and provider spending limits. The current limiter is per process and IP. Anthropic bills tokens and Azure speech assessment meters audio usage. Browser speech services may process audio remotely. Azure requires both server variables and explicit clip submission. Disable tracing for personal data.

The app stores settings, practice dates, totals and phrase identifiers in local storage. It keeps dialogue in memory. Audio comparison uses a temporary object URL. No account sync or server database is enabled. Use Settings → Privacy to export or reset. Hosting and speech services can have independent logs.

### Android

Install JDK 21, Android SDK 35 and set JAVA_HOME and ANDROID_HOME. From the root run

    npm ci
    ./apps/mobile/build.ps1 debug

Find app-debug.apk under apps/mobile/android/app/build/outputs/apk/debug. CI uploads a ZIP on main. Debug builds are for testing and CI debug signing keys can change. Uninstalling loses local progress, so export first.

For a private release key, run keytool -genkeypair -keystore <secure-path-outside-repo>/charigaru.jks -alias charigaru -keyalg RSA -keysize 4096 -validity 10000. Store the key and passwords securely with an offline backup. Supply STORE_FILE as an absolute path plus STORE_PASSWORD, KEY_ALIAS and KEY_PASSWORD via a secret manager. Increment versionCode and versionName in apps/mobile/android/app/build.gradle before each release.

    ./apps/mobile/build.ps1 apk
    ./apps/mobile/build.ps1 aab

Outputs appear under apk/release and bundle/release in the same outputs directory. For workflow_dispatch supply KEYSTORE_BASE64 instead of STORE_FILE in GitHub Actions secrets plus the other three secrets. Verify signatures and test on hardware before distribution.

### Remaining release gates

- Add authenticated profiles, PostgreSQL persistence, full localization, provider coverage checks, speech streaming, expanded lessons and sound-specific drills. Validate using human-labeled speech and multilingual safety and quality evaluations. No LangSmith dataset has been uploaded.
- Measure warm voice response against 2.5 seconds. Proposed budgets are a 20 MB APK and a 3 second cold start on a midrange Android device. Measure on hardware before release.
- Complete accessibility and RTL QA, data retention review, published privacy policy, Play data safety form, microphone justification, age rating, screenshots, signing, internal testing and rollback validation. Signed downloads, store release and update prompts are pending.

