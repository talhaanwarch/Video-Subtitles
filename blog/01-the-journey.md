---
title: "I Built a Full SaaS Nobody Used — and I'd Do It Again"
description: "An ML engineer's nine months building an AI subtitle generator. The AI was the easy part. The web app was new. It went live, got no users, and became something better: open source, and a story worth sharing."
date: 2026-06-14
tags: [saas, ai, machine-learning, indie-hacking, whisper, asr]
draft: true
series: "Building an AI Subtitle Generator"
---

It started with Ertuğrul.

I am from Pakistan, and like many people here, I love Turkish historical dramas.
It began with *Diriliş: Ertuğrul* and never stopped: *Uyanış: Büyük Selçuklu*,
*Barbaros*, the show about Jalal ud-Din, and these days my favorite, *Mehmed:
Fetihler Sultanı*. If you know them, you know.

Here is the problem with being a big fan in Pakistan. The subtitled episodes come
out fast, usually within about 24 hours of release, long before any dubbed
version. Twenty-four hours is impressive work by the fan-sub community. But for
someone as hooked as me, a day feels like forever. I did not want to wait that
long to find out what happened to Mehmed. One night, watching the clock instead
of the screen, I had the thought every engineer eventually has about some small
problem in their life: *I could just build this myself.*

That thought is how most side projects start. This is the story of what happened
next: a quick prototype, two months of building things I had never built before,
a quiet launch, seven months of silence, and a decision I am happy with. It is
not a success story in the usual sense. I think it is a better one.

## Where I started

A little background first, because it changes what this project really was for me.

I am not a beginner. I would call myself a Python expert. Most of my career has
been in machine learning: building neural networks, fine-tuning models, and
serving them through APIs. Speech recognition is familiar ground. Back in 2022, I
[fine-tuned an Urdu speech model on 100 hours of
audio](https://huggingface.co/Talha/urdumodel). So the AI side of a subtitle tool
was work I already knew well: transcription, alignment, cleaning up text with an
LLM, translation.

What I had never done was build a real web application. My websites had always
been small, throwaway pages to show off a model. I had never used a real
database, a login system, a Redis cache, signed file storage, or background jobs.
I had never built the full machine that turns a model into a service people can
log into and use.

So this project had an unusual shape. The hard part for most people, the AI, was
the easy part for me. The part nobody shows off, the plumbing, was the real
challenge. And that was exactly why I wanted to do it. I had three reasons: to
finally get subtitles for my Turkish dramas, to live through the full life of a
web app, and to see how far AI coding tools could take me in areas I did not know.

My first instinct, I will admit, was the lazy one. As a Python person, my reflex
was to build a single API endpoint: send it a video, get a subtitled video back,
done. I could have finished that in a weekend. I chose not to. I built the whole
website around it, because the website was the point. The full life cycle was the
thing I had never done.

One more detail that mattered later: I have an RTX 3090 at home. That GPU let me
run the heavy speech models on hardware I already owned, instead of paying per
minute for an API. Remember it. It comes back.

## The prototype: ten days that worked

The first version was not an app. It was a Python pipeline, and it came together
in about ten days in mid-August. It went fast, because this was the kind of work
I had done for years.

It grew step by step. Pull the audio out of a video. Separate the voices from the
background music, so the model is not confused by a loud soundtrack. Run it
through Whisper, and later WhisperX, for timestamps that matched people's mouths.
Pass the rough transcript through an LLM to clean it up. Translate it. Then burn
clean subtitles back onto the video. I wrapped all of this in FastAPI and added a
small job queue.

It was about 4,400 lines of Python, and it worked. I gave it an episode and got
back something I could actually watch. On my own GPU, in minutes, with no 24-hour
wait. That is the high every builder chases: the moment an idea becomes real.

But this was the part I already knew how to do. The real challenge, the reason I
had started, was still ahead.

## The long middle: everything I had never built

This next part was new to me, and it was humbling. To go from "works on my
machine" to "a stranger can log in and use it," I started over in a fresh repo.
Then I spent two months building all the machinery I had always skipped.

The first thing I built was a way for people to sign in. Authentication sounds
basic, but I had never done it before, and it humbled me fast.

Storage came next, and it taught me the first real lesson of the project. The
obvious choice was to keep uploaded videos on the same server that runs the
website. The trouble is that the server is tiny. It is the cheapest plan Hostinger
sells: one CPU, 4 GB of memory, and 40 GB of disk. A few videos would have filled
it by the end of the day. So I went and learned how cloud storage works: where to
keep large files, and how to share them safely without leaving them open to anyone
who finds the link. The details are in the next post. What matters here is the
shape of the lesson. A small disk forced me to learn something I had put off for
years.

That became the rule for everything after it: build it as cheaply as I possibly
could. Part of that was simple necessity, because I had no budget. Part of it was
a game I enjoyed. How much real software can you run for almost nothing? That one
question guided nearly every decision I made afterward.

Real videos are large and slow to upload, so the whole flow had to run in the
background. Upload first, then process, while the screen honestly shows progress
instead of just spinning. I added a real database to store everything, and tests
so I would know when I broke something. None of this was hard to understand. But
all of it was new, and new is slow.

Then came the product decisions. These have nothing to do with models and
everything to do with running a service. Quotas, so one person could not use up
my whole GPU budget in an afternoon. Tiers (free, standard, premium) with
different features at each level. One of these changes shipped, quietly removed
features it should not have, got reverted, and was redone properly the next day.
The git history remembers, even when I wish it did not.

Then came the boring but necessary hardening, the kind of work I had never
thought about as an ML person. A captcha, so bots could not flood the queue. A
contact form that did not leak my email to scrapers. Error tracking, so I heard
about crashes before my users did. A Redis cache, so the dashboard felt fast. A
separate GPU box, so the web server and the heavy work did not fight over one
machine. Remember the 3090? The local option stayed in the design the whole time.
I could run the work on hardware I already owned instead of paying for every
minute.

The prototype was 4,400 lines. The product passed 20,000, across three languages
and several services. And here is the lesson I will never forget: the AI was
maybe one-fifth of the work, and it was the easy fifth. Everything that turns a
clever model into something a real person can trust with their video was the
other 80%. That was the part worth learning.

## How I really used AI

I had promised myself I would see how far AI could take me. The way I used it
surprised even me. For the parts I wanted to truly own, the backend and the AI
pipeline, I did not ask the AI to write the code. I asked it to teach me.

Instead of "build me an Express API with login," I would ask it to explain how
Express works. How middleware fits together. How a login token moves through the
system. Then I would read the explanation, understand it, and write the code
myself. That is how I learned Express. That is how I picked up dozens of web
concepts I had skipped for years: signed URLs, caching, captcha, background jobs.
The AI was my patient teacher, available any time. It was not my ghostwriter.

I did this for a reason. I wanted to know every line of my own code. If you want
to take something all the way to production, really live, with real users who hit
real edge cases, you cannot be a stranger to your own codebase. A bug does not
care that an AI wrote the line. You are the one who has to fix it at 2 a.m.

I did let AI write some code directly, where it made sense. It built a throwaway
first frontend, just so I had something to click on. The frontend was never my
interest. And once, I pointed it at the whole codebase to hunt for bugs. That
paid off: it found a real race condition, a CORS mistake, and a shutdown that was
not clean. But even then, I made it explain each bug before I accepted the fix.

The honest summary: AI made my learning much faster, but it did not replace the
learning. It was an accelerator, not a shortcut. By the end, I had not just
shipped the web layer I always avoided. I actually understood it. That was the
whole point.

## Going live, to silence

In the autumn, I put it online at autovidify.com. It has everything: sign up,
upload a video or paste a link, choose your languages and options, watch the
progress bar, and download clean subtitles. By any normal measure, it is a
finished product.

Nobody came.

Not in a dramatic, painful way. In a quiet way. The truth is that I completely
failed to market it. I am an engineer. I built the thing and then went silent,
which is its own kind of answer. And the subtitle market is crowded: free tools,
paid tools, tools built into every big platform. I had made a real thing, and the
world already had plenty just like it.

For what it is worth, I was never chasing profit. My hope was small: that someone
might use it and pay just enough to break even. Not a business, just not a money
pit. Even that did not happen. At one point I had the AI core running on a rented
GPU for about $50 a month, serving no one. So I did the only sensible thing. I set
up a fallback, so the app could route around that idle GPU to a cheaper
pay-as-you-go service. I was engineering my way around the cost of being ignored.

Then the commits stopped. For about seven months, the repo sat still. The app
stayed online, served no one, and waited.

I will not pretend that felt good. There is a specific, lonely feeling in
finishing something complete and polished, and watching it matter to no one. If
you have ever shipped a side project into an internet that did not care, you know
the silence I mean.

## What I decided to do

This is where the story turns, and where I made my peace.

I started for three reasons, and all three came true. I wanted subtitles for my
Turkish dramas, and now I make them on a GPU in my own home, with no waiting. I
wanted to live the full life of a web app, the whole machine I had skipped for my
entire ML career, and I did, every slow and eye-opening step of it. And I wanted
to know what building with AI tools really feels like, and now I do, with real
details instead of hype.

By those measures, this was never a failure. The only thing it failed at was the
one goal I added late: becoming a business, in a market that did not need another
option. That is not a tragedy. That is just information.

So instead of letting it rot as a private monument to a market I misjudged, I am
doing two things. First, I am open-sourcing the whole thing. The crowded market
that makes it a bad business makes it a good gift. An ML engineer who is curious
about real web architecture, or a web developer who is curious about an AI
pipeline, can read a complete, deployed, three-service app instead of another
to-do example. Second, I am writing it all down: this post, and two technical
deep-dives coming next. One on how the parts fit together, and one on the AI
itself.

A product nobody used becomes a story many people can learn from. That is a trade
I am happy to make.

If you have ever poured months into something the world ignored, build it anyway.
You do not always get users. You always get the lessons. And sometimes the
lessons are the part worth keeping.

*Next: the architecture. Three services in three languages, how they talk to each
other, the pipeline step by step, and why a gaming GPU in my house became a real
infrastructure decision.*
