---
title: "How the Subtitle Generator Actually Works (Three Services, Three Languages)"
description: "A clear walkthrough of the system: one video's journey from upload to download, across a React frontend, a Node backend, and a Python AI core, plus the money decisions that shaped it."
date: 2026-06-14
tags: [architecture, fastapi, nodejs, aws-s3, whisper, system-design]
draft: true
series: "Building an AI Subtitle Generator"
---

In the [first post](#) I told you *why* I built an AI subtitle generator that
nobody used. This post is the part I enjoy most: *how it works.*

It is written for two kinds of readers. The ML engineer who wants to see what a
real web app looks like inside. And the web developer who wants to see how an AI
pipeline is wired in. I will follow one video through the whole system, from the
moment you press "upload" to the moment you download the finished subtitles. Along
the way, I will stop at the decisions that taught me something. Almost all of them
came from one thing: money.

## Three services, and why

The app has three separate parts:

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

Why split it into three? Because the three jobs are very different. The
**frontend** is just the screen the user sees. The **backend** is the
coordinator: login, database, quotas, file storage, and talking to everything
else. The **AI core** is the heavy worker. It needs a GPU, a pile of Python ML
libraries, and the freedom to work on a one-hour video for several minutes
without blocking anything else. If I forced all three into one program, every web
request would fight the GPU for resources. Keeping them separate lets each one
live where it makes sense. As you will see, the AI core can even run on a
different machine.

### Why two languages, not one

The obvious question is: why Node *and* Python? Why not write everything in one
language? The answer is part belief, part curiosity.

I have worked in Python and AI since 2018. For most of that time, Python was the
only language anyone would seriously use for machine learning. But around 2024, as
OpenAI's models became the center of so many projects, I saw a real shift. More
and more AI work moved into TypeScript. So I chose Node for the coordinator. It is
lighter than Python, it uses fewer resources, it handles many users at once, and,
just as honestly, I wanted to learn it.

But I kept the AI core in Python on purpose. Python is still the best home for
real ML models. And I had a plan in the back of my mind the whole time: one day I
want to serve my own fine-tuned models. Training models is my background, and I
have fine-tuned a speech model before. A Python core keeps that door open. So the
split is not an accident. It is Node for the web muscle, and Python for the AI
brain.

## Following one video through the system

The best way to understand a system is to follow one request through it. So let
us upload an episode.

### 1. Upload, but reserve the quota first

You pick a file and press upload. The backend does something that looks backward
at first: before it stores anything, it reserves your quota. It creates a database
row marked `UPLOADING`. Then, in the background, it claims a quota slot first,
uploads the file to S3 second, and starts processing last. Reserve, then work. If
anything fails along the way, the slot is given straight back.

The reason is simple fairness. The pipeline fails sometimes, and it makes no sense
to charge a user for something that failed. So the quota is reserved up front to
prevent abuse, but always returned if the work does not finish. Nothing clever
here. I just do not want to bill people for my own bugs.

### 2. The instant reply, and the background worker

Processing a one-hour video takes minutes. I cannot make the user's browser wait
on an open connection that whole time. So the upload endpoint replies almost right
away: "got it, it is queued." The real work then happens in a background task that
updates the database as it goes.

This is the most important pattern in the whole app. The reply is fast, the work
is slow, and the database is the bridge between them. The browser finds out what
happened later, by asking.

### 3. Choosing where the AI runs (the cheap-GPU trick)

When the backend is ready to process, it does not just call "the AI service." It
chooses one at runtime, based on configuration. This is one of my favorite pieces
of cost engineering in the whole project.

I rented a very cheap GPU on vast.ai to run transcription myself. But a cheap GPU
is not always online, and paying for it while nobody uses the app is a waste. So
before sending a job, the backend checks whether my GPU box is awake. If it
answers, the job goes there. If it does not, the backend quietly switches to a
pay-as-you-go API (Groq) instead. I never have to change the code. The choice
lives in the database, and it is decided live, for each video.

The same idea runs through the whole transcription layer. Faster-whisper on my own
hardware. Groq when I want a cheap per-minute price. AssemblyAI for premium
quality. I change a value, not a file.

### 4. The two services share a secret

The backend now calls the Python core at its `/process/video` endpoint. It hands
over the video's signed S3 link and the configuration. Both services are mine, and
neither is open to the public, so they do not use user logins. Instead they share
one secret key, sent in a header, that both sides check on every internal call. It
is not fancy. But it means the Python core only does work for my backend, and my
backend only accepts updates from the core.

On the Python side, FastAPI takes the request, checks the key, schedules the
pipeline as a background task, and replies "processing started" right away. The
same fast-reply, slow-work pattern, one level deeper.

### 5. The pipeline

Now the AI core does the work I actually knew how to do. It is a simple, straight
pipeline. Each step reports its progress and saves its output as an "artifact":

1. **Download** the media from the signed S3 link.
2. **Extract the audio** from the video (skipped if you uploaded audio directly).
3. **Separate the vocals** from the music (optional; it helps when the soundtrack
   is loud, and the next post explains why).
4. **Transcribe** with the chosen engine (faster-whisper, Groq, or AssemblyAI).
5. **Summarize once** (only if you turned on enhancement or translation) — a
   cost-saving trick the next post explains.
6. **Enhance** the rough transcript with an LLM (optional).
7. **Translate** it to your target language (optional).
8. **Render** the final video, with subtitles either burned in or as a separate
   track.
9. **Clean up** every temporary file, always, even after a failure.

Each step is timed and sends a progress update. So the user watching the dashboard
sees the steps go by almost live: "Separating vocals... Generating subtitles...
Translating..."

### 6. Python computes, Node remembers

This is the cleanest rule in the whole system, and it is worth stating plainly.
The Python core does AI and nothing else. It never touches the database. It knows
nothing about users, login, quotas, or captchas. All of that (state, identity,
limits, security) belongs to the Node backend. The AI core is a worker with no
memory: audio in, subtitles out.

So how does the worker's progress reach the database it cannot see? It reports
back. As the pipeline runs, the Python core sends small updates to the backend.
"I am 60% done, transcribing now." "This video is 47 minutes long." "Here is the
finished summary and title." "Here is the rendered video file." The backend is the
only thing that writes to the database. It takes each update, changes the right
row, clears the related caches so the next check shows fresh data, and marks the
video `COMPLETED` when progress reaches 100.

This split is what keeps the two halves independent. The AI core can be restarted,
moved to a different GPU, or swapped for a cheaper provider, and the data is never
at risk, because the core never held the data in the first place. The backend owns
the truth. The worker just does the work and reports back.

### 7. Polling, and getting the files

How does your browser know the job is done? It asks. Every few seconds it checks
the status endpoint and reads the progress field. I will be honest about this
choice. WebSockets would be the proper, real-time answer, and it is on my someday
list. But polling is simple, it works, and for a progress bar that updates every
few seconds, simple won. There was no grand reason. Sometimes the boring choice is
the right one.

When the job is done, you download the results. But the files live in a private S3
bucket. There are no public links. So the backend creates a signed link on
demand: a temporary URL that works for one hour and then stops.

## The decisions money made for me

You may have noticed a pattern in that walkthrough. Almost every choice traces
back to a budget. That is no accident. As I said in the first post, I set out to
run this for as close to nothing as possible. Being broke turned out to be the
most useful constraint of the whole project. Here are the four decisions money
made for me, and what each one taught me.

### Storage: a 40 GB disk forced my hand

The whole site runs on the cheapest Hostinger VPS there is: 1 CPU, 4 GB of RAM,
and 40 GB of disk. The obvious place to store uploaded videos was that same
server. They would have filled 40 GB in an afternoon. So I learned S3, which is
very cheap for this. And because I did not want every upload sitting at a public,
guessable link, I learned signed URLs: links that work for a short time and then
expire. One storage problem taught me two things at once: object storage, and
time-limited access.

### Compute: moving the heavy work off the small box

That same 4 GB box cannot transcribe audio, and it certainly cannot burn subtitles
into video. That work is very heavy. So the Python core runs on a separate GPU
machine. I looked at RunPod for its serverless model, where you pay per second of
computation, which beats per-minute API prices once traffic is high. And I looked
at vast.ai for cheap raw GPUs. The health check and fallback from earlier is what
makes this safe: the web app on the small box, the heavy work on a GPU elsewhere,
and an automatic switch to a paid API when the GPU is asleep.

### Caching: polling was hammering the database

Remember that every browser checks the status endpoint every few seconds. Multiply
that by every video in progress, and the database takes a beating answering the
same question again and again. So data that changes often and is read often gets a
short-lived Redis cache: a few seconds for status, a little longer for lists and
analytics. Every change clears the related keys, so nobody sees stale progress.
Login and internal updates are never cached. The polling choice created the
caching need. They are two sides of one coin.

### Uploads: Cloudflare's 100 MB wall

Cloudflare limits request bodies to 100 MB, and many episodes are larger. The fix
was chunked uploads. The browser cuts the file into pieces and sends them one at a
time, through a small flow: start, send a chunk, send another chunk, finish, with
an option to cancel. The backend puts the pieces back together, and only then
starts processing. Another limit, another thing learned.

## A confession about the frontend

I have to be honest about one part of this system. I did not write the frontend,
and I barely understand it. I am an ML and backend person, and my frontend
knowledge is close to zero. So the entire React app was written by AI.

It was the hardest part to get right, not because of logic, but because of taste.
I would ask an AI to design the screen, and it would give me something that worked
but looked very plain. After many tries, I built a strange little assembly line
that actually worked:

1. Generate a design in **Lovable** (on the free plan).
2. Take a **screenshot** of it.
3. Give the screenshot to **Gemini** and ask it to write a prompt that describes
   the design.
4. Give that prompt to my coding assistant (**Kilo Code** or **Claude**) to write
   the actual React code.

One AI to design, one to turn the design into words, one to turn the words into
code. No single tool got me there alone. This is the exact opposite of how I built
the backend, where I insisted on understanding every line. The frontend is the one
place I let go of the wheel completely. I think that contrast is one of the honest
lessons of this project.

## What I would do differently

Since I am open-sourcing this, it is only fair to point at the weak spots:

- **WebSockets instead of polling** for progress. The real-time feel would be
  nicer, and it would be easier on the database.
- **A real job queue** (something like BullMQ) instead of fire-and-forget
  background tasks. I would get retries, visibility, and backpressure for free.
- **It runs on a single instance.** The design could scale out with some work, but
  I never needed it to. You read the first post; you know why.
- And yes, **the demo link on the landing page is broken**, and I just left it.

## …which leaves the hard part

None of this is exotic. There is no distributed-systems wizardry here, just a
complete, deployed app where every decision traces back to a constraint. A tiny
VPS made me learn S3. A polling loop made me learn Redis. A sleeping GPU made me
write a fallback. That is what building the whole thing end to end teaches you,
and it is exactly the part tutorials skip.

But notice what all of it is *for*. The storage, the queueing, the callbacks, the
caching: every piece exists to feed one component. That is the AI, which has to
turn an hour of Turkish dialogue into subtitles that line up with people's mouths.
That is the genuinely hard part. It is the part I knew best coming in. And getting
it to work well on a budget was its own long fight. That is the last post.
