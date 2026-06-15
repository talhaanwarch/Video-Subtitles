---
title: "How the Subtitle Generator Actually Works (Three Services, Three Languages)"
description: "A clear walkthrough of the system: one video's journey from upload to download, across a React frontend, a Node backend, and a Python AI core, plus the money decisions that shaped it."
date: 2026-06-14
tags: [architecture, fastapi, nodejs, aws-s3, whisper, system-design]
draft: true
series: "Building an AI Subtitle Generator"
---

In the [first post](/blog/the-journey) I told you why I built an AI subtitle generator that
nobody used. This post is the part I enjoy most: how it actually works.

Two kinds of readers might like it. The ML engineer who wants to see what a real
web app looks like under the hood. And the web developer who wants to see how an
AI pipeline gets wired in. I will follow one video through the whole system, from
the moment you press upload to the moment you download finished subtitles, and I
will stop at the decisions that taught me something. Nearly all of them trace back
to one thing: money.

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
             (Supabase)    (cache)    (file storage)   (heavy work)
```

Why three? Because the three jobs could not be more different. The frontend is
just the screen the user sees. The backend is the coordinator: login, database,
quotas, file storage, and talking to everyone else. The AI core is the heavy
worker. It wants a GPU, a pile of Python ML libraries, and the freedom to chew on
a one-hour video for several minutes without holding up anything else. Force all
three into one program and every web request would fight the GPU for resources.
Keep them apart and each one can live where it belongs. As you will see, the AI
core can even live on a different machine entirely.

### Why two languages, not one

The obvious question is: why Node and Python? Why not write the whole thing in one
language? The answer is part conviction, part curiosity.

I have lived in Python and AI since 2018. For most of those years, Python was the
only language anyone reached for to do machine learning. But around 2024, as
OpenAI's models became the center of so many projects, I watched the ground shift.
More and more AI work moved into TypeScript. So I put the coordinator in Node on
purpose. It is lighter than Python, it uses fewer resources, it handles a crowd of
users comfortably, and, just as honestly, I wanted to learn it.

I kept the AI core in Python on purpose too. Python is still the best home for
real ML models. And a quiet plan sat in the back of my mind the whole time: one
day I want to serve my own fine-tuned models. Training models is my background,
and I have fine-tuned a speech model before. A Python core keeps that door wide
open. So the split is not an accident of history. It is Node for the web muscle,
and Python for the AI brain.

## Following one video through the system

The best way to understand a system is to follow a single request through it. So
let us upload an episode.

### 1. Upload, but reserve the quota first

You pick a file and press upload. The backend does something that looks backward
at first: before it stores anything, it reserves your quota. It creates a database
row marked `UPLOADING`. Then, in the background, it claims a quota slot first,
uploads the file to S3 second, and starts processing last. Reserve, then work. If
anything breaks along the way, the slot goes straight back.

The reason is plain fairness. The pipeline fails sometimes, and it makes no sense
to charge someone for work that failed. So the quota is held up front to stop
abuse, but always returned if the job does not finish. Nothing clever here. I just
refuse to bill people for my own bugs.

### 2. The instant reply, and the background worker

Processing a one-hour video takes minutes. I cannot make the browser sit on an
open connection that whole time. So the upload endpoint answers almost at once:
got it, it is queued. The real work happens in a background task that updates the
database as it goes.

This is the most important pattern in the whole app. The reply is fast, the work
is slow, and the database is the bridge between them. The browser learns what
happened later, simply by asking.

### 3. Choosing where the AI runs (the cheap-GPU trick)

When the backend is ready to process, it does not just call the AI service. It
chooses one at runtime, from configuration. This is one of my favorite pieces of
penny-pinching in the whole project.

I rented a dirt-cheap GPU on vast.ai to run transcription myself. But a cheap GPU
is not always awake, and paying for it while nobody uses the app is money down the
drain. So before sending a job, the backend knocks on my GPU box to see if it is
up. If it answers, the job goes there. If it stays quiet, the backend quietly
switches to a pay-as-you-go API instead. I never touch the code to make that
choice. It lives in the database, and it is decided fresh for every single video.

The same idea runs through the whole transcription layer. Faster-whisper on my own
hardware. Groq when I want a cheap per-minute rate. AssemblyAI when I want premium
quality. I change a value, not a file.

### 4. The two services share a secret

Now the backend calls the Python core at its `/process/video` endpoint, handing
over the video's signed S3 link and the configuration. Both services are mine, and
neither faces the public, so they skip user logins. Instead they share one secret
key, sent in a header, that each side checks on every internal call. It is not
fancy. But it means the Python core only does work for my backend, and my backend
only trusts updates from the core.

On the Python side, FastAPI takes the request, checks the key, schedules the
pipeline as a background task, and answers "processing started" right away. The
same fast-reply, slow-work pattern, one level deeper.

### 5. The pipeline

Now the AI core does the work I actually knew how to do. It is a simple, straight
line. Each step reports its progress and saves its output as an artifact:

1. **Download** the media from the signed S3 link.
2. **Extract the audio** from the video (skipped if you uploaded audio directly).
3. **Separate the vocals** from the music (optional; it helps when the soundtrack
   is loud, and the next post explains why).
4. **Transcribe** with the chosen engine (faster-whisper, Groq, or AssemblyAI).
5. **Summarize once** (only if you turned on enhancement or translation), a
   cost-saving trick the next post explains.
6. **Enhance** the rough transcript with an LLM (optional).
7. **Translate** it into your target language (optional).
8. **Render** the final video, with subtitles burned in or kept as a separate
   track.
9. **Clean up** every temporary file, always, even after a failure.

Every step is timed and reports back, so the person watching the dashboard sees
the stages roll by almost live: separating vocals, generating subtitles,
translating.

### 6. Python computes, Node remembers

This is the cleanest line I drew in the whole system, and it is worth saying
plainly. The Python core does AI and nothing else. It never touches the database.
It knows nothing about users, logins, quotas, or captchas. All of that, the state
and identity and limits and security, belongs to the Node backend. The AI core is
a worker with no memory: audio in, subtitles out.

So how does the worker's progress ever reach a database it cannot see? It reports
back. As the pipeline runs, the Python core sends the backend small updates. I am
60 percent done, transcribing now. This video is 47 minutes long. Here is the
finished summary and title. Here is the rendered video file. The backend is the
only thing that writes to the database. It takes each update, changes the right
row, clears the related caches so the next check shows fresh data, and marks the
video `COMPLETED` when progress reaches 100.

That split is what keeps the two halves independent. The AI core can be restarted,
moved to another GPU, or swapped for a cheaper provider, and the data is never at
risk, because the core never held the data to begin with. The backend owns the
truth. The worker just does the work and reports home.

### 7. Polling, and getting the files

How does your browser know the job is done? It asks. Every few seconds it checks
the status endpoint and reads the progress number. I will be honest about this
one. WebSockets would be the proper, real-time answer, and they sit on my someday
list. But polling is simple, it works, and for a progress bar that ticks every few
seconds, simple won. There was no grand theory behind it. Sometimes the boring
choice is the right one.

When the job finishes, you download the results. But the files live in a private
S3 bucket, with no public links. So the backend mints a signed link on demand: a
temporary URL that works for one hour and then stops.

## The decisions money made for me

You may have spotted the pattern running through that walkthrough. Almost every
choice traces back to a budget. That is no accident. As I said in the first post,
I set out to run this for as close to nothing as possible, and being broke turned
out to be the most useful constraint of the whole project. Here are the four
decisions money made for me, and what each one taught me.

### Storage: a 40 GB disk forced my hand

The whole site runs on the cheapest Hostinger VPS there is: one CPU, 4 GB of RAM,
40 GB of disk. The obvious place to keep uploaded videos was that same server.
They would have filled 40 GB in an afternoon. So I learned S3, which is
wonderfully cheap for this. And because I did not want every upload sitting at a
public, guessable link, I learned signed URLs: links that work for a short time
and then expire. One storage problem, two lessons at once: object storage, and
time-limited access.

### Compute: moving the heavy work off the small box

That same 4 GB box cannot transcribe audio, and it certainly cannot burn subtitles
into video. That work is brutal. So the Python core runs on a separate GPU
machine. I looked at RunPod for its serverless model, where you pay by the second
of computation, which beats per-minute API prices once traffic climbs. And I
looked at vast.ai for cheap raw GPUs. The health check and fallback from earlier
is what makes the split safe: the web app on the small box, the heavy work on a
GPU somewhere else, and an automatic switch to a paid API when the GPU is asleep.

### Caching: polling was hammering the database

Remember that every browser checks the status endpoint every few seconds. Multiply
that by every video in flight, and the database spends its life answering the same
question over and over. So data that changes often and is read often gets a
short-lived Redis cache: a few seconds for status, a little longer for lists and
analytics. Every change clears the related keys, so nobody sees stale progress.
Logins and internal updates are never cached. The polling choice created the
caching need. They are two sides of one coin.

### Uploads: Cloudflare's 100 MB wall

Cloudflare caps request bodies at 100 MB, and plenty of episodes are bigger. The
fix was chunked uploads. The browser slices the file into pieces and sends them
one by one, through a small flow: start, send a chunk, send another, finish, with
the option to cancel. The backend stitches the pieces back together and only then
begins processing. Another wall, another thing learned.

## A confession about the frontend

I have to come clean about one part of this system. I did not write the frontend,
and I barely understand it. I am an ML and backend person, and my frontend
knowledge rounds to zero. So the entire React app was written by AI.

It was the hardest part to get right, not because of the logic, but because of
taste. I would ask an AI to design a screen, and it would hand me something that
worked and looked utterly forgettable. After enough rounds of that, I built a
strange little assembly line that actually worked:

1. Generate a design in **Lovable** (on the free plan).
2. Take a **screenshot** of it.
3. Hand the screenshot to **Gemini** and ask it to write a prompt describing the
   design.
4. Hand that prompt to my coding assistant (**Kilo Code** or **Claude**) to write
   the real React code.

One AI to design, one to turn the design into words, one to turn the words into
code. No single tool got me there alone. It is the exact opposite of how I built
the backend, where I insisted on knowing every line. The frontend is the one place
I let go of the wheel completely, and I think that contrast is one of the honest
lessons of this project.

## What I would do differently

Since I am open-sourcing this, it is only fair to point at the cracks:

- **WebSockets instead of polling** for progress. The real-time feel would be
  nicer, and gentler on the database.
- **A real job queue**, something like BullMQ, instead of fire-and-forget
  background tasks. I would get retries, visibility, and backpressure for free.
- **It runs on a single instance.** The design could spread across many machines
  with some work, but I never needed it to. You read the first post; you know why.
- And yes, **the demo link on the landing page is broken**, and I simply let it
  sit.

## …which leaves the hard part

None of this is exotic. There is no distributed-systems wizardry here, just a
complete, deployed app where every decision traces back to a constraint. A tiny
VPS made me learn S3. A polling loop made me learn Redis. A sleeping GPU made me
write a fallback. That is what building the whole thing end to end teaches you, and
it is exactly the part the tutorials skip.

But look again at what all of it is *for*. The storage, the queueing, the
callbacks, the caching: every piece exists to feed one component. That is the AI,
which has to turn an hour of Turkish dialogue into subtitles that land on the right
faces at the right moment. That is the genuinely hard part. It is the part I knew
best walking in. And getting it to work well on a budget was a long fight of its
own. That is the last post.

---

**Part 2 of a three-part series.**

- Part 1: [I Built a Full SaaS Nobody Used](/blog/the-journey)
- Part 3: [How I Got Good Subtitles Out of Cheap AI Models](/blog/cheap-ai-pipeline)

The whole project is open source (MIT) on GitHub: [talhaanwarch/Video-Subtitles](https://github.com/talhaanwarch/Video-Subtitles).
