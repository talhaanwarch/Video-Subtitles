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
- **AI core:** Python + FastAPI on a dedicated GPU (RTX 3090 local path +
  RunPod). Pipeline: audio extract → optional vocal separation → transcribe
  (local Whisper / WhisperX / Groq / AssemblyAI) → optional LLM enhance →
  optional translate → render (burn-in or soft subs) → upload artifacts.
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

## 7. TODO before publishing / open-sourcing
- [ ] Pick license (MIT) — fix both `LICENSE` and README (currently proprietary).
- [ ] Secrets audit on BOTH repos' git history (the prototype was briefly public).
- [ ] Rotate any key ever committed to `Subtitle-Generation` (it was public for a bit).
- [ ] Clean placeholder text in README (`github.com/user/repo`, `[Your Name]`).
- [ ] Decide hosting for posts (Hashnode/dev.to now, own Astro blog later).
