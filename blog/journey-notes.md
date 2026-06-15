# Journey Notes — Building an AI Subtitle Generator (source material)

> Working notes for the blog series. Not the final post — this is the raw,
> reconstructed timeline + motivation + lessons, mined from the git history of
> two repos. We turn this into polished posts later.

---

## 1. Background & motivation (who I am + why I built this)

**Important framing — I'm an ML engineer, not a web beginner.** Python expert;
career mostly in neural networks, fine-tuning, and deploying models behind APIs.
Speech recognition is home turf — in 2022 I fine-tuned an Urdu ASR model on 100h
of audio (https://huggingface.co/Talha/urdumodel). I'd built plenty of throwaway
single-page sites to demo models, but **never a real web app** with a database,
authentication, Redis cache, signed storage, background jobs, etc.

So the project had a lopsided shape: the **AI half was the easy part** (familiar);
the **web-application half was the genuine frontier** (new). That contrast is the
spine of the story.

The Turkish-drama angle, with specifics:
- From **Pakistan**; hooked on **Turkish historical dramas**.
- The arc: *Diriliş: Ertuğrul* → *Uyanış: Büyük Selçuklu* → *Barbaros* → the
  Jalal ud-Din series (*Mendirman Celaleddin*) → current all-time favorite
  *Mehmed: Fetihler Sultanı*.
- In Pakistan, **fan-subtitled** episodes appear ~**24 hours** after release
  (before any dubbed version). As a die-hard, even 24h is too long to wait — that
  impatience was the literal spark ("I could just build this myself").

Three reasons it actually happened:
1. **Scratch the itch** — subtitles for the dramas, instantly, on my own GPU.
2. **Experience the full web lifecycle** — the whole apparatus I'd skipped my
   whole ML career (auth, DB, cache, storage, deploy, monitoring).
3. **Test AI coding agents** — how far they could carry me through the
   *unfamiliar* (web) parts (Claude Code, Cursor).

Architecture-shaping constraint: **I have an RTX 3090 at home**, so I kept a
**local processing path** (local Whisper / WhisperX on my own GPU) alongside the
cloud/API options — heavy models on hardware I already owned, no per-minute cost.

The honest ending up front: **the app is live (autovidify.com), fully featured,
and has no real users.** The subtitle market is saturated; I can't realistically
monetize it. So the goal pivoted — from "launch a product" to **"share the
journey and open-source it."** This series is that.

---

## 2. The arc in one paragraph

Started as a scrappy Python pipeline to scratch a personal itch (Turkish subs),
proved the core idea in ~10 days, then spent two months turning it into a
genuine full-stack SaaS — auth, S3, quotas, a React UI, a GPU worker, caching,
monitoring, deployment. Shipped it live. Nobody came. It sat idle for ~7 months.
Now I'm opening it up and writing about everything I learned.

---

## 3. Timeline / phases (reconstructed from git history)

### Phase 0 — The Prototype  (`Subtitle-Generation` repo · Aug 14–25, 2025 · 24 commits · ~4.4k LOC Python)
Pure pipeline, no app shell. Goal: does this even work?

- **Aug 14** — Initial commit.
- **Aug 15** — Translation option; subtitle background box for readability;
  config system; first local-Whisper test.
- **Aug 16** — Input video language support; translation bug fixes; **audio
  separator** (vocals vs background music); first full pipeline test.
- **Aug 17–18** — Implemented **WhisperX** (better alignment/timestamps).
- **Aug 20–21** — Code restructuring into modules; **added FastAPI** (turning a
  script into a service).
- **Aug 22** — Baseline transcript-LLM code; font config in YAML;
  enable/disable subtitle generation toggle.
- **Aug 25** — General improvements / cleanup.

Module layout at this stage: `downloader` (YouTube), `separator`,
`transcriber` (local / groq / whisperx), `llm` (`enhancer` + `translator`),
`subtitles` renderer, `pipeline` runner, and a `fastapi` app with a `job_queue`.

> Narrative beat: this is the "it works on my machine" high. Everything after is
> the much harder work of making it work for *other* people.

### Phase 1 — Full-stack foundation  (`Video-Subtitles` repo · Aug 31 – Sep 9, 2025)
Rebuilt as a real app. (Note: fresh repo — clean slate from the prototype.)

- **Aug 31** — Claude Code GitHub workflow wired in (#1); **swapped storage to
  AWS S3** with signed URLs (#2); spec'd Groq + AssemblyAI as ASR alternatives (#5).
- **Sep 5** — De-duplicated summary generation to cut LLM cost (#12); **end-to-end
  test suite** (#13); language-specific font mapping + validation for 50+ langs (#14).
- **Sep 6** — Async upload/processing (daemon thread, `UPLOADING` status so the
  UI feels responsive) (#21); persist summary + title to DB (#22).
- **Sep 7** — Logging + per-step execution timing (#25).
- **Sep 9** — Audio-file upload support (#29); **first AI-generated frontend**
  (explicitly "for testing, will be replaced") (#30); context-aware
  summarization for better names/terms (#32).

### Phase 2 — Productization  (Sep 13 – Sep 28, 2025)
Turning features into a *product* with limits, security, and structure.

- **Sep 13** — Frontend refactor (#33); ASR backend selector in the UI (#35).
- **Sep 15–16** — **Quota system** for video/audio (#39, #45); **tier-based
  feature gating** (FREE/STANDARD/PREMIUM/ENTERPRISE) (#47 → reverted in #48 →
  redone properly in #49); Docker Compose (#51).
  - *Lesson beat:* #47→#48→#49 is a great honest story — shipped a tier change,
    it silently removed features, reverted, did it right.
- **Sep 20** — Prompt + Whisper quality improvements (#54).
- **Sep 21** — **Internal API key** between Node and Python services (#56/#57);
  full async refactor of the Python app (#59); began moving the Python app to a
  **separate GPU box** (#60, RunPod).
- **Sep 26** — **Redis caching** on backend + auth (#64/#67); two AI bug-review
  PRs via Cursor caught real concurrency/CORS/shutdown bugs (#65, #66); Swagger
  API docs (#68).

### Phase 3 — Going live & hardening  (Oct 2025)
The unglamorous "real users could touch this" work.

- **Oct 5** — Frontend v2 improvements (#69).
- **Oct 10** — Python app on its own GPU instance, merged (#60).
- **Oct 11** — **Cloudflare captcha** (#76); **contact form** + email-scraping
  protection (#77); user **feedback** feature (#78); **Sentry error logging**
  (#79); mobile layout fixes. (Very busy day.)
- **Oct 12–13** — More FE polish; font rendering fix.
- **Oct 31** — Subtitle display improvements (#80); UI/UX + theme + registration
  UX fixes (#81).

### Phase 4 — Polish & scale  (Nov 2025)
- **Nov 1** — Compress separator output; configurable font size.
- **Nov 9** — Updated LLM model; added retry mechanisms.
- **Nov 14** — **Chunked uploads** to get around Cloudflare's 100 MB limit (#83).
- **Nov 15** — Tier-aware file-size limits (#85).

### ⏸️ The gap  (Nov 15, 2025 → Jun 13, 2026 · ~7 months)
No commits. The app was live and finished-enough. No users arrived. This is the
emotional center of the story: what it feels like to build something complete
that nobody uses, and deciding what to do with it.

### Phase 5 — The pivot  (Jun 2026)
- **Jun 13–14** — **Cobalt integration** to import videos by URL (YouTube,
  TikTok, X, etc.) (#88/#89); demo video modal on the landing page (#90);
  Cloudflare tunnel networking fix (#91).
- **Now** — Decision to **open-source + write this series**.

---

## 4. Final architecture (for the technical post)

- **Frontend:** React 18 + TypeScript + Vite, Tailwind + shadcn/ui, Zustand,
  React Query. Polling-based progress.
- **Backend:** Node + Express + TypeScript, Prisma + PostgreSQL (Supabase),
  Supabase Auth (+ Google OAuth), AWS S3 with signed URLs, Redis cache, Zod
  validation, Sentry. Orchestrates the pipeline via callbacks.
- **AI core:** Python + FastAPI on a dedicated GPU. Transcription = **faster-whisper**
  locally (chosen for speed + long-audio VRAM), with **Groq** (~$0.111/hr, cheap)
  and **AssemblyAI** (premium-tier quality) as cloud options. Compute can run on
  **RunPod** (serverless, per-computation pricing) or **vast.ai** (cheap GPU, with
  fallback-to-Groq config). **Provider choice is database config, not code.**
  Pipeline: audio extract → optional vocal separation → transcribe → optional LLM
  enhance → optional translate → render (burn-in or soft subs) → upload artifacts.
  Resource-heavy **subtitle burning** is offloaded from the Hostinger VPS to the GPU box.
  Input: **file upload OR paste a link** (Cobalt integration).
- **Ops:** Cloudflare tunnel + captcha, Docker Compose, chunked uploads.
- **Scale:** ~20k LOC in the app repo (3 languages) + ~4.4k in the prototype.

---

## 5. Themes / lessons to draw out (the "why anyone should read this" angle)

- **Scratch-your-own-itch is the only motivation that survives 9 months.** The
  Turkish-drama need outlasted the "build a SaaS" ambition.
- **The prototype → product gap is enormous.** ~4.4k lines became ~20k, and most
  of that new code was *not* the cool AI part — it was auth, quotas, billing
  tiers, uploads, error handling, deployment.
- **Building with AI agents, honestly assessed.** What Claude Code / Cursor did
  well (whole features, refactors, bug-hunt PRs like #65/#66) and where they
  needed steering (the #47→#48→#49 revert).
- **AI as teacher, not ghostwriter.** For the parts he wanted to own (backend,
  AI pipeline) he asked AI to write *tutorials*, learned from them, then wrote the
  code himself. Learned Express this way. Wanted to "know every inch of the code"
  — the only way to take something to full production. Let AI write code directly
  only for low-stakes parts (throwaway frontend) and bug-hunting reviews
  (#65/#66), and even then made it explain the bugs. Accelerator, not substitute.
- **Constraints teach.** Storage decision driven by reality: cheapest Hostinger
  KVM VPS (1 vCPU / 4 GB RAM / 40 GB disk) couldn't hold videos → AWS S3 (cheap)
  → didn't want public URLs → learned signed/expiring URLs. One constraint,
  several concepts learned.
- **Use the hardware you have.** Keeping a local 3090 path changed the cost model.
- **Shipping ≠ users.** A complete, polished, live product can still get zero
  traction in a saturated market — and that's a normal, survivable outcome.
- **From product to gift.** Reframing "failed to monetize" as "share the
  journey + open-source" is a healthier and more useful ending.

---

## 6. Proposed post breakdown

1. **The journey post (narrative):** motivation → prototype → full-stack →
   live → no users → the gap → open-sourcing. (This file is its skeleton.)
2. **The architecture deep-dive (technical):** the 3-service design, callback
   orchestration, the AI pipeline, the local-GPU choice.
3. **(Optional) Building a SaaS with AI agents:** what worked, what didn't,
   concrete PR examples.

---

## 8. Author's in-the-moment thinking (raw Q&A — source of truth)

### The restart — why a full website
- First instinct was just an **API endpoint** (his Python comfort zone): download
  video → POST to endpoint → get burned-subtitle video back. Done.
- Deliberately chose to build a **complete website instead**, specifically to
  *experience the full web-dev lifecycle*. The website was the point, not the
  minimum path to subtitles.

### ASR / model selection (the real reasoning)
- Has a 3090. Could run vanilla `openai/whisper`, but **VRAM is the constraint** —
  his videos are long (often >1 hour), which eats VRAM.
- Evaluated **WhisperX** and **faster-whisper**; **chose faster-whisper because
  it's fast** (and VRAM-friendlier for long audio).
- Compared cloud options on **price**, wanted the most affordable: **Groq ≈
  $0.111 per hour of audio transcription** — "super affordable."
- **AssemblyAI** is a bit better in quality → reserved as the **premium-tier**
  option.

### GPU architecture — RunPod, serverless, and config-driven backends
- Tried **RunPod** because he wanted a **serverless** option.
- Cost model tradeoff: **Groq charges per minute of audio; RunPod charges per
  minute of computation.** At higher traffic the economics flip.
- Key RunPod advantage: move the **resource-heavy subtitle *burning*** off the
  cheap Hostinger VPS onto RunPod (the Hostinger box can't handle it).
- The unifying design: **all backend choices live as configuration in the
  database**, so he can switch ASR/compute providers (faster-whisper / Groq /
  AssemblyAI / RunPod / vast.ai) **without changing code.**

### Monetization mindset
- **Not chasing profit.** The wish was modest: that someone might use it and pay
  *just enough to break even.* Genuinely glad to be learning the complete web-dev
  cycle — that was the real return.

### The launch-prep burst (Oct 11)
- Once he decided **other people should use it**, he needed defenses:
  - **Captcha** to stop spam — first time using **Cloudflare Turnstile** (though
    a Cloudflare user since his WordPress days, ~2016–2017).
  - **Per-video feedback forum** — he *knew* transcription wouldn't be perfect and
    wanted a channel for "room to improve."
  - **Sentry** to actually hear about errors.

### Marketing failure + the cost-control gap
- Built the product but **"failed totally to market it."**
- Left minor shortcomings go (e.g., the **demo link on the site doesn't work**).
- Considered hosting the AI app on **vast.ai** (super-cheap GPU) but it cost
  **~$50/month with nobody using it.**
- Clever response: added a **config that uses the vast.ai server if it's
  available, otherwise falls back to Groq** — pay-for-idle-GPU avoidance.

### The June revival — the Cobalt serendipity
- Was researching a separate **"Hermes" agent**: download a YouTube video and
  email a summary.
- Hit YouTube's strictness — it **blocks servers** — and went looking for how
  those "paste a link, download the video" sites actually work. Considered
  **Apify**.
- During that research found **Cobalt** (github.com/imputnet/cobalt) and
  **instantly realized it was the missing piece** in the subtitle app — until then
  he had to **manually download then upload**.
- Integrated Cobalt → now **two input modes: upload a file OR paste a link.**
- Uses Cobalt **as-is** — doesn't claim deep knowledge of its internals.

### More Q&A (round 2)
- **Why Supabase auth:** already using **Supabase for the database**, so Supabase
  Auth was the natural fit — and the clinching reason, **it's free.** Pragmatic,
  not a comparison-shopping decision.
- **Why polling, not WebSockets:** honest answer — **polling just seemed simpler.**
  No deep rationale; simplicity won. (WebSockets stayed on the "planned" list.)
- **Frontend is 100% AI — he has zero FE knowledge.** Self-describes as "an AI and
  backend guy." This is the *one* place he didn't learn every inch; he leaned on AI
  entirely. Honest and worth keeping as contrast to the BE/AI "know every inch" ethic.
  - Great anecdote: AI-coded designs kept looking unappealing. So his workflow
    became: generate a design in **Lovable** (free tier) → **screenshot it** →
    feed the screenshot to **Gemini** and ask Gemini to **write a prompt** →
    hand that prompt to his coding assistant (**Kilo Code** or **Claude**) to
    write the actual React code. A multi-AI relay to get a frontend that looked good.
- **Quota-before-S3 / refund-on-failure — the reasoning is simply fairness:**
  "the pipeline fails and it makes no sense to charge a user for what failed."
  Not over-engineering; just not billing people for your own failures.
- **Why TWO languages (Node + Python), not one:**
  - In AI/Python since **2018**; for years Python was the *only* imaginable
    language for AI. Around **2024**, with OpenAI models everywhere, he saw a
    shift — more AI projects adopting **TypeScript**.
  - **Node for the backend:** lighter-weight, lower resource use than Python, can
    handle more traffic — and he **wanted to learn Node**.
  - **Python for the AI core:** still the best language for AI/ML models. Crucially,
    in the back of his mind is the plan to **serve his own fine-tuned models**
    (his ASR background) — keeping Python preserves that option.

### ML pipeline Q&A (round 4) — the spine is COST
The unifying theme: **everything in the ML pipeline is shaped by saving money.**
- **Hardest problem:** handling spaces and **aligning words to time as the person
  speaks** (word-level alignment).
- **Why segmentation everywhere:**
  - Can't send a whole (1hr+) audio to ASR at once → must segment.
  - Can't send the whole ASR transcript to an LLM either — **it starts
    hallucinating** → must batch.
- **Cheap LLMs on purpose:** "I was not using the best LLM; my main goal is to
  save cost." Affordable LLM + segmentation + **summary-as-context** is what made
  cheap models usable.
- **Summary reason (confirmed):** because segmentation/batching loses global
  context (and is done to cut cost), the one-shot summary feeds context back into
  every batch → consistent names/terms.
- **TOON experiment — PR #87:** tried implementing **TOON** (a compact,
  token-efficient data format, alternative to JSON) to shrink payloads and cut
  token cost. "This is how obsessed I am with cost saving." (Experiment; not in
  merged main history.)
- **Speed:** transcription takes ~**the same wall-clock time as the video length**
  (1hr video ≈ 1hr) on his setup. **It did replace the 24-hour fan-sub wait.**
- **The music problem:** loud music makes ASR err; **vocal separation helps**
  (to an extent). Content **without music transcribes very well.**
- **words_to_sentences = pure heuristic:** watched several clips, eyeballed which
  settings gave the best result, landed on those magic numbers. "Reference style"
  = the subtitle feel he was aiming for by eye.
- **faster-whisper tuning = hit-and-trial** (beam/best_of/VAD), not formally benchmarked.
- **Honest quality verdict:** "not 100% perfect, but you can understand what's
  going on in the movie very well." No-music content: excellent.

---

## 9. TODO before publishing / open-sourcing
- [ ] Pick license (MIT) — fix both `LICENSE` and README (currently proprietary).
- [ ] Secrets audit on BOTH repos' git history (the prototype was briefly public).
- [ ] Rotate any key ever committed to `Subtitle-Generation` (it was public for a bit).
- [ ] Clean placeholder text in README (`github.com/user/repo`, `[Your Name]`).
- [ ] Decide hosting for posts (Hashnode/dev.to now, own Astro blog later).
