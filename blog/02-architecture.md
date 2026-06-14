---
title: "How the Subtitle Generator Actually Works (Three Services, Three Languages)"
description: "A grounded architecture deep-dive: following one video from upload to download across a React frontend, a Node backend, and a Python AI core — plus the cost-driven decisions that shaped it all."
date: 2026-06-14
tags: [architecture, fastapi, nodejs, aws-s3, whisper, system-design]
draft: true
series: "Building an AI Subtitle Generator"
---

In the [first post](#) I told the story of *why* I built an AI subtitle
generator nobody used. This one is the part I actually enjoy: *how it's built.*

If you're an ML engineer who's curious what a real web app looks like under the
hood, or a web developer curious how an AI pipeline is wired in, this is for you.
I'm going to follow a single video all the way through the system — from the
moment you hit "upload" to the moment you download burned-in subtitles — and stop
along the way at the decisions that taught me something. Almost every one of them
came from a constraint, usually money.

## Three services, and why

The app is three separate pieces:

```
┌──────────────┐      ┌──────────────────┐      ┌────────────────────┐
│   Frontend   │◄────►│   Node Backend   │◄────►│   Python AI Core   │
│ React + Vite │ HTTP │ Express + Prisma │ HTTP │      FastAPI       │
└──────────────┘      └────────┬─────────┘      └─────────┬──────────┘
                               │                          │
                  ┌────────────┼───────────┐              │
                  ▼            ▼           ▼               ▼
              Postgres      Redis        AWS S3         GPU box
             (Supabase)    (cache)    (file storage)  (the heavy lifting)
```

Why split it up? Because the three jobs have completely different shapes. The
**frontend** is just UI. The **backend** is the coordinator — auth, database,
quotas, file storage, talking to everyone. The **AI core** is a beast that wants
a GPU, a pile of Python ML libraries, and the freedom to chew on a one-hour video
for several minutes without blocking anything else. Forcing those into one
process would mean every web request fights the GPU for resources. Keeping them
separate means each can live where it makes sense — and, as you'll see, the AI
core can even live on a *different machine* entirely.

### Why two languages, not one

The obvious question is: why Node *and* Python? Why not do the whole thing in one
language? The honest answer is part conviction, part curiosity.

I've lived in Python and AI since 2018, and for most of that time Python was the
*only* language anyone would seriously reach for to do machine learning. But
around 2024, as OpenAI's models became the center of gravity for so many
projects, I watched a real shift happen — more and more AI work moving into
**TypeScript**. So I deliberately put the **coordinator in Node**: it's lighter
than Python, leans on fewer resources, handles concurrent traffic comfortably,
and — just as honestly — I *wanted to learn it.*

But I kept the **AI core in Python on purpose.** Python is still the best home
for actual ML models, and there's a plan in the back of my mind this whole time:
I want the option to serve my *own* fine-tuned models someday (training models is
my background — I've fine-tuned ASR before). A Python core keeps that door wide
open. So the language split isn't an accident of history; it's Node for the web
muscle, Python for the AI brain, each playing to its strength.

## The journey of one video

The best way to understand a system is to trace one request through it. So let's
upload an episode.

### 1. Upload — but charge the quota first

You pick a file and hit upload. The backend does something that looks
backwards at first: **before it stores anything, it reserves your quota.**

The order reads a little backwards: create a database row marked `UPLOADING`,
then — in the background — try to claim a quota slot *first*, push the file to S3
*second*, and kick off processing *last*. Claim, then work. And if anything fails
anywhere along that chain, the slot is handed straight back.

The reasoning is just fairness. As I put it to myself at the time: *the pipeline
fails sometimes, and it makes no sense to charge a user for something that
failed.* So the quota is reserved up front to prevent abuse, but always handed
back if the work doesn't complete. Nothing clever — just don't bill people for
your own bugs.

### 2. The instant "201" and the background worker

Here's the thing about processing a one-hour video: it takes minutes. You cannot
make the user's browser sit on an open HTTP connection that whole time. So the
upload endpoint returns a `201 Created` almost immediately — "got it, it's
queued" — and the real work happens in a **fire-and-forget background task** that
updates the database as it goes.

This is the single most important pattern in the whole app: **the response is
fast, the work is slow, and the database is the bridge between them.** The user's
browser will find out what happened later by asking.

### 3. Picking where the AI runs (the cheap-GPU trick)

When the backend is ready to process, it doesn't just call "the AI service." It
*chooses* one, at runtime, based on configuration — and the logic here is one of
my favorite bits of cost engineering in the whole project.

I rented a dirt-cheap GPU (on vast.ai) to run transcription myself. But a cheap
GPU isn't always up, and paying for it while nobody uses the app is a waste. So
before sending a job, the backend **pings my own GPU box with a quick health
check. If it answers, the job goes there. If it doesn't, the backend
transparently falls back to a pay-per-use API (Groq)** and reroutes the request.
I never have to touch the code to switch — the preference lives in the database
config and gets resolved live, per video.

That same idea — *provider as configuration, not code* — runs through the whole
ASR layer. Faster-whisper on my own hardware, Groq when I want cheap-per-minute,
AssemblyAI for premium quality. Flip a value, not a file.

### 4. The two services talk over a shared secret

The backend now makes an HTTP call to the Python core's `/process/video`
endpoint, handing it the video's **signed S3 URL** (more on those below) and the
config. These two services are both mine and never face the public, so instead of
user tokens they authenticate with a single shared secret — an internal API key
that rides along in a header and that both sides check on every internal call.
It's not fancy, but it means the Python core won't process work from anyone
except my backend, and my backend won't accept callbacks from anyone except the
core.

On the Python side, FastAPI takes the request, validates that key, schedules the
actual pipeline as a **background task**, and immediately returns "processing
started." Same fast-response/slow-work pattern, one layer deeper.

### 5. The pipeline

Now the AI core does the work I actually knew how to do. It's a clean linear
pipeline, and every stage reports progress back and uploads its output as an
"artifact":

1. **Download** the media from the signed S3 URL.
2. **Extract audio** from the video (skipped if you uploaded audio directly).
3. **Separate vocals** from background music — optional, but it noticeably helps
   transcription when the soundtrack is loud (more on that in the next post).
4. **Transcribe** with the chosen engine (faster-whisper / Groq / AssemblyAI).
5. **Summarize once** — if you asked for LLM enhancement or translation, it
   generates one shared summary so later steps stay consistent and I don't pay
   for the same context twice.
6. **Enhance** the raw transcript with an LLM (optional).
7. **Translate** to your target language (optional).
8. **Render** the final video — subtitles either burned in or as a soft track.
9. **Clean up** every temp file, always, even on failure.

Each step wraps itself in timing and a progress callback, so the user watching
the dashboard sees "Separating vocals… Generating subtitles… Translating…" tick
by in near real time.

### 6. Python computes, Node remembers

This is the cleanest line I drew in the whole system, and it's worth stating
plainly: **the Python core does AI and nothing else.** It never touches the
database, and it knows nothing about users, auth, quotas, or captchas. All of
that — state, identity, billing limits, security — belongs to the Node backend.
The AI core is a stateless worker: audio in, subtitles out.

So how does the worker's progress make it back into the database it can't see? It
**reports home.** As the pipeline runs, the Python core sends little updates to
the backend — "I'm 60% done, transcribing now," "this video turned out to be 47
minutes," "here's the finished summary and title," "here's the rendered video
file." The backend is the *only* thing that writes to the database: it takes each
report, updates the right row, clears the relevant caches so the next poll sees
fresh data, and marks the video `COMPLETED` when progress reaches 100.

That split is what keeps the two halves independent. The AI core can be
restarted, moved to a different GPU, or swapped for a cheaper provider without
ever putting the data at risk — because it was never holding the data in the
first place. The backend owns the truth; the worker just does the work and phones
home.

### 7. Polling, and getting the files back

How does your browser know it's done? It **polls** — it asks `/status/:id` every
few seconds and reads the progress field. I'll be honest about this choice:
WebSockets would be the "proper" real-time answer, and it's on my someday-list.
But polling is *simple*, it works, and for a progress bar that updates every few
seconds, simple won. I'm not going to pretend there was a grand rationale —
sometimes the right call is the boring one.

When it's done, you download the results. But the files live in a **private** S3
bucket — there are no public URLs. So the backend mints a **signed URL** on
demand: a temporary link that works for one hour and then dies. That brings us to
the decisions worth dwelling on.

## The decisions money made for me

You might have noticed a pattern in that walkthrough: almost every choice traces
back to a budget. That's no accident. As I said in the first post, I set out to
run this for as close to nothing as possible — and being broke turned out to be
the most productive constraint of the whole project. Here are the four decisions
money made for me, and what each one taught me.

### Storage: a 40 GB VPS forced my hand

My whole site runs on the cheapest Hostinger VPS there is — 1 vCPU, 4 GB RAM,
40 GB of disk. The obvious place to store uploaded videos was that same server.
Videos would have filled 40 GB in an afternoon. So I learned **S3**, which is
almost absurdly cheap for this. And because I didn't want every upload sitting at
a guessable public URL, I learned **signed URLs** — links that grant access for a
short window and expire. One storage constraint taught me object storage *and*
time-limited access control.

### Compute: getting the heavy lifting off the cheap box

That same 4 GB VPS obviously can't transcribe or, worse, *burn subtitles into
video* — that's brutally resource-heavy. So the Python core runs on a separate
GPU machine. I explored RunPod for its serverless model (you pay per second of
computation, which beats per-minute API pricing once traffic is high enough) and
vast.ai for raw cheap GPUs. The health-check-and-fallback function from earlier
is what makes that split safe: the web app on the tiny VPS, the muscle on a GPU
elsewhere, and an automatic downgrade to a paid API when the GPU is asleep.

### Caching: the database was getting hammered by polling

Remember that every client polls `/status/:id` every few seconds? Multiply that
by every in-flight video and the database takes a beating answering the same
question over and over. So volatile, frequently-read data gets a short-lived
**Redis cache** (a few seconds for status, a bit longer for lists and
analytics), and every mutation invalidates the relevant keys so nobody sees stale
progress. Auth and callbacks are deliberately *not* cached. The polling decision
created the caching need — they're two sides of one coin.

### Uploads: Cloudflare's 100 MB wall

Cloudflare caps request bodies at 100 MB, and plenty of episodes are bigger. The
fix was **chunked uploads**: the file is sliced client-side and sent piece by
piece through a small lifecycle — `init` → `chunk` → `chunk` → … → `finalize`,
with an `abort` for cleanup. The backend reassembles and only then starts
processing. Another limit, another thing learned.

## The frontend confession

I have to be honest about one part of this system: **I didn't write the
frontend, and I barely understand it.** I'm an ML and backend person; my
front-end knowledge rounds to zero. So the entire React app is AI-written.

And it was genuinely the hardest part to get *right*, not because of logic but
because of taste. I'd ask an AI to design the UI and it would produce something
that worked and looked utterly generic. After enough rounds of that, I invented a
ridiculous little assembly line that actually worked:

1. Generate a design in **Lovable** (on the free tier).
2. **Screenshot** the result.
3. Feed the screenshot to **Gemini** and ask it to *write me a prompt* describing
   that design.
4. Hand that prompt to my coding assistant (**Kilo Code** or **Claude**) to write
   the actual React.

A multi-AI relay — one tool to design, one to translate design into words, one to
turn words into code — because no single one got me there alone. It's the exact
opposite of how I built the backend, where I insisted on understanding every
line. The frontend is the one place I let go of the wheel completely, and I think
that contrast is itself one of the honest lessons of this project.

## What I'd do differently

Since I'm open-sourcing this, fairness demands I point at the warts:

- **WebSockets over polling** for progress — the real-time experience would be
  nicer and lighter on the database.
- **A real job queue** (something like BullMQ) instead of fire-and-forget
  background tasks — I'd get retries, visibility, and backpressure for free.
- **It's single-instance.** The architecture would scale horizontally with a bit
  of work, but I never needed it to, because — well, you read the first post.
- And yes, **the demo link on the landing page is broken**, and I just let it be.

## The takeaway

None of this is exotic. There's no distributed-systems wizardry here. What there
*is* — and what I think makes it worth reading — is a complete, honest,
deployed application where you can see every decision and the constraint that
forced it. A tiny VPS made me learn S3. A polling loop made me learn Redis. A
sleeping GPU made me write a fallback. That's what building the whole thing
end-to-end actually teaches you, and it's exactly the part the tutorials skip.

The code is open source now. If you want to see how the pieces fit together for
real, go read it — and if you build something better on top of it, that would
make this whole detour worth it.
