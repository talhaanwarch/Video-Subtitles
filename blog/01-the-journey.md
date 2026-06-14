---
title: "I Built a Full SaaS Nobody Used — and I'd Do It Again"
description: "An ML engineer's nine months building an AI subtitle generator: the part I knew cold, the part I'd never done, going live to silence, and why I'm open-sourcing it instead of mourning it."
date: 2026-06-14
tags: [saas, ai, machine-learning, indie-hacking, whisper, asr]
draft: true
series: "Building an AI Subtitle Generator"
---

It started with Ertuğrul.

I'm from Pakistan, and like a lot of people here I fell hard for Turkish
historical dramas. It began with *Diriliş: Ertuğrul* and never let go — *Uyanış:
Büyük Selçuklu*, *Barbaros*, the series on Jalal ud-Din, and these days my
all-time favorite, *Mehmed: Fetihler Sultanı*. If you know, you know.

Here's the thing about being a die-hard fan in Pakistan. The subtitled versions
of new episodes show up fast — usually within about 24 hours of release, well
before any dubbed version. Twenty-four hours is genuinely impressive work by the
fan-sub community. It is also, for someone as obsessed as me, an *eternity*. I
didn't want to wait a day to find out what happened to Mehmed. And one night,
staring at the clock instead of the screen, I had the thought every engineer
eventually has about an inconvenience in their life: *I could just build this
myself.*

That thought is how most side projects begin. This is the story of where it went
— through a fast, familiar prototype, two months of building things I'd
genuinely never built before, a quiet launch, seven months of silence, and a
decision I'm honestly happy about. It's not a success story in the way the
internet usually means it. I think it's a better one.

## Where I was coming from

A bit of context, because it changes what this project actually *was* for me.

I'm not a beginner. I'd call myself a Python expert, and most of my career has
been spent in machine learning — building neural networks, fine-tuning models,
and deploying them behind APIs. Speech recognition in particular is home turf:
back in 2022 I [fine-tuned an Urdu ASR model on 100 hours of
audio](https://huggingface.co/Talha/urdumodel). So when it came to the *AI* half
of a subtitle generator — transcription, alignment, cleaning up transcripts with
an LLM, translation — I knew exactly what I was doing.

What I had *never* done was build a real web application. My websites had always
been throwaway single-pagers to demo a model. I had never lived with a
production database, an authentication system, a Redis cache, signed file
storage, background job processing — the whole apparatus that turns a model into
a *service people can actually log into and use.*

So this project had a lopsided shape from day one. The part everyone thinks is
hard — the AI — was the part I found easy. The part nobody puts on a highlight
reel — the plumbing — was the real frontier. That was exactly why I wanted to do
it. I had three reasons, really: scratch the Turkish-drama itch, finally
experience the *full* lifecycle of a web app end to end, and see how far AI
coding agents could carry me through the unfamiliar parts.

In fact, my very first instinct was the lazy one. I'm a Python person — my
reflex was to build a single API endpoint: feed it a video, get back a
subtitled video, done. I could have had that in a weekend. I deliberately
*didn't*. I chose to build the whole website around it precisely because the
website was the point — the lifecycle was the thing I'd never done.

One practical detail that quietly shaped everything later: I have an RTX 3090 at
home. That GPU meant I could run the heavy speech-to-text models on hardware I
already owned instead of paying per-minute for an API. Keep it in mind — it
comes back.

## The prototype: ten days on home turf

The first version wasn't an app. It was a Python pipeline, and it came together
in about ten days in mid-August — fast, because this was the kind of work I'd
been doing for years.

Piece by piece it grew: pull the audio out of a video, separate the voices from
the background music so the transcription wouldn't choke on a dramatic Ottoman
soundtrack, run it through Whisper (and then WhisperX, for timestamps that
actually lined up with people's mouths), pass the messy transcript through an LLM
to tidy it up, translate it, and finally burn clean subtitles back onto the
video. I wrapped it in FastAPI and gave it a little job queue.

About 4,400 lines of Python, and it *worked*. I fed it an episode and got back
something genuinely watchable — on my own GPU, in minutes, no 24-hour wait.
That's the high every builder chases — the moment the idea stops being an idea.

But this was the part I already knew how to do. The actual challenge — the reason
I'd started — was still waiting.

## The long middle: everything I'd never built

Here's the part that was new to me, and it was humbling. To go from "works on my
machine" to "a stranger could log in and use this," I started over in a fresh
repo and spent two months building the entire apparatus I'd always skipped.

People needed accounts, so: authentication — a first for me. Then storage, and
this is a good example of how a real constraint teaches you something. The
obvious solution was to just keep the videos on the same server hosting the
website. Except my server is the cheapest Hostinger KVM VPS there is — 1 vCPU,
4 GB of RAM, and 40 GB of disk. Videos would have filled that in an afternoon.
So I went looking and landed on AWS S3, which is almost absurdly cheap for this
kind of thing. But then: I didn't want every uploaded video sitting behind a
public URL anyone could stumble onto. Which is how I learned about **signed
URLs** — links that grant access for a short window and then expire. One small
storage decision, and I'd picked up object storage and time-limited access
control on the way.

That little episode set the tone for the entire project, so it's worth naming
now: I decided to build this thing as *cheaply as humanly possible.* Partly
because I had no budget, partly because it became a genuinely fun game — how much
real software can you run for almost nothing? That constraint, more than any
grand design, shaped nearly every technical decision I made. You'll see it
everywhere in the two posts that follow this one.

Uploads of real videos are big and slow, so the whole flow had to go
asynchronous — upload, then process in the background, with the interface
honestly reporting progress instead of just spinning. I added a proper database
to remember everything, and tests so I'd know when I broke it. None of this was
conceptually hard. All of it was *new*, and new is slow.

Then came the product decisions that have nothing to do with models and
everything to do with running a service. Quotas, so one person couldn't burn my
entire GPU budget in an afternoon. Tiers — free, standard, premium — with
different features at each level. (One of these changes shipped, quietly deleted
features it shouldn't have, got reverted, and got redone properly the next day.
The git history remembers, even when I'd rather it didn't.)

And then the truly unglamorous hardening I'd never had to think about as an ML
person: a captcha so bots didn't flood the queue, a contact form that didn't
leak my email to scrapers, error tracking so I'd hear about crashes before my
users did, a Redis cache so the dashboard felt instant, a separate GPU box so the
web server and the heavy lifting weren't fighting over one machine. Remember the
3090? The local path stayed in the design the whole way — I could process on my
own hardware instead of paying for every minute, which quietly changed the entire
cost model.

The prototype was 4,400 lines. The product crossed 20,000, across three
languages and a small fleet of services. And here's the lesson that's now
tattooed on my brain: **the AI was maybe a fifth of the work, and it was the easy
fifth.** Everything that turns a clever model into something a real person can
trust with their video — that was the other 80%, and that was the part worth
learning.

## How I actually used AI (it's not what you'd expect)

I'd promised myself I'd see how far AI could take me, and the way I used it
surprised even me. For the parts I wanted to truly own — the backend, the AI
pipeline — **I didn't ask the AI to write the code at all. I asked it to write me
a tutorial.**

Instead of "build me an Express API with authentication," I'd ask it to teach me
how Express works, how middleware fits together, how auth flows actually move a
token around. Then I'd read the tutorial, understand it, and write the code
myself. That's how I learned Express. That's how I picked up the dozens of
web-stack concepts I'd skipped my whole ML career — signed URLs, caching layers,
captcha flows, background jobs. The AI was my patient, on-demand instructor, not
my ghostwriter.

There's a reason I did it this way: **I wanted to know every inch of the code.**
If you're going to take something all the way to production — really live, with
real users who could hit real edge cases — you can't be a stranger to your own
codebase. The bugs don't care that an AI wrote the line. You're the one who has
to understand it at 2 a.m.

I did let AI write code directly in a couple of places where it made sense — a
throwaway first frontend just so I had something to click on (frontend was never
my interest), and at one point I pointed an agent at the whole codebase purely to
hunt for bugs. That last one earned its keep: it surfaced real issues — a
concurrency race, a CORS misconfiguration, a shutdown that wasn't graceful. But
even then, I made it *explain* each bug before I accepted the fix.

The honest summary: AI compressed my learning curve from months to days, but it
didn't replace the learning. It was an accelerator, not a substitute for
understanding — and by the end I hadn't just shipped the web layer I'd always
skipped, I actually *understood* it. Which was the entire point.

## Going live, to silence

In the autumn I put it online — autovidify.com. It has everything: sign up,
upload a video or paste a link, pick your languages and options, watch the
progress bar, download clean subtitles. By any reasonable measure, a finished
product.

Nobody came.

Not in a dramatic, crushing way. In the quiet way. The truth is I **failed
totally to market it.** I'm an engineer; I built the thing and then went quiet,
which is its own kind of answer. And the subtitle market is brutally saturated —
free tools, paid tools, tools baked into every major platform. I'd built a real
thing, and the world already had plenty of real things exactly like it.

For what it's worth, I was never chasing profit. My honest hope was modest: that
someone, somewhere, might use it and pay *just enough to break even.* Not a
business — just not a money pit. Even that didn't happen. At one point I had the
AI app running on a cheap vast.ai GPU for about $50 a month, serving no one. So I
did the only sensible thing: I wrote a config that uses the vast.ai server if
it's up and quietly falls back to a pay-per-use API if it isn't — engineering my
way around the cost of being ignored.

And so the commits stopped. For about seven months, the repository sat perfectly
still. The app stayed up, served no one, and waited.

I won't pretend that felt good. There's a specific, lonely flavor to finishing
something complete and polished and watching it matter to no one. If you've ever
shipped a side project into an indifferent internet, you know exactly the silence
I mean.

## What I decided to do with it

Here's where the story turns, and where I've made my peace.

I went in for three reasons, and three reasons came true. I wanted subtitles for
my Turkish dramas — and now I generate them on a GPU in my own home, no waiting.
I wanted to live the full lifecycle of a web app, the whole apparatus I'd spent
my ML career skipping — and I did, every unfamiliar, slow, illuminating stage of
it. And I wanted to know what building with AI agents really felt like — and now
I do, with specifics instead of hype.

By those measures, this was never a failure. The only thing it failed at was the
one goal I'd quietly bolted on near the end — becoming a business — in a market
that didn't need another option. That's not a tragedy. That's just information.

So instead of letting it rot as a private monument to a market I misjudged, I'm
doing two things. I'm **open-sourcing the whole thing** — the saturated market
that makes it a bad business makes it a perfectly good *gift*. An ML engineer
curious about real web architecture, or a web developer curious about an AI
pipeline, can read a complete, deployed, three-service application instead of
another to-do app. And I'm **writing it all down** — this post, and two technical
deep-dives coming next: one on how the pieces fit together, and one on the AI
itself.

A product nobody used becomes a story plenty of people can learn from. That's a
trade I'm happy to make.

If you've ever poured months into something the world shrugged at — build it
anyway. You don't always get the users. You always get the lessons, and
sometimes those turn out to be the part worth keeping.

*Next up: the architecture deep-dive — three services in three languages, how
they talk to each other, the AI pipeline step by step, and why a gaming GPU in my
house ended up being a real infrastructure decision.*
