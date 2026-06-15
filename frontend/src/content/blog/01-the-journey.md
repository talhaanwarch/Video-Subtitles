---
title: "I Built a Full SaaS Nobody Used — and I'd Do It Again"
description: "An ML engineer's nine months building an AI subtitle generator. The AI was the easy part. The web app was new. It went live, got no users, and became something better: open source, and a story worth sharing."
date: 2026-06-14
tags: [saas, ai, machine-learning, indie-hacking, whisper, asr]
draft: true
series: "Building an AI Subtitle Generator"
---

It started with Ertuğrul.

I am from Pakistan, and like a lot of people here, I fell hard for Turkish
historical dramas. It began with *Diriliş: Ertuğrul* and never let go: *Uyanış:
Büyük Selçuklu*, *Barbaros*, the series about Jalal ud-Din, and these days my
favorite, *Mehmed: Fetihler Sultanı*. If you know them, you know.

Being a die-hard fan in Pakistan comes with one small torture. The subtitled
episodes arrive fast, usually within about a day of release, long before any
dubbed version. A day is impressive work by the fan-sub community. For someone as
hooked as me, a day is forever. One night, watching the clock instead of the
screen, waiting to find out what happened to Mehmed, I had the thought every
engineer eventually has about some small annoyance in their life: I could just
build this myself.

That thought is how most side projects are born. This is the story of where it
went: a quick prototype, two months of building things I had never built before,
a quiet launch, seven months of silence, and a decision I have made peace with.
It is not a success story in the usual sense. I think it is a better one.

## Where I started

A little background first, because it changes what this project really was for me.

I am not a beginner. I would call myself a Python expert, and most of my career
has lived in machine learning: building neural networks, fine-tuning models,
serving them behind APIs. Speech recognition in particular is home ground. Back
in 2022, I [fine-tuned an Urdu speech model on 100 hours of
audio](https://huggingface.co/Talha/urdumodel). So the AI half of a subtitle tool
was a road I had walked many times: transcription, alignment, cleaning up text
with an LLM, translation.

The web half was a road I had never set foot on. My websites had always been
small, throwaway pages to show off a model. I had never lived with a real
database, a login system, a Redis cache, signed file storage, or background jobs.
I had never built the full machine that turns a model into something a stranger
can log into and use.

So the project had a lopsided shape. The part most people find hard, the AI, was
the easy part for me. The part nobody puts in a demo, the plumbing, was the real
mountain. And that was exactly why I wanted to climb it. I had three reasons: to
finally get subtitles for my dramas, to live through the entire life of a web app,
and to see how far AI coding tools could carry me through ground I did not know.

My very first instinct, I will admit, was the lazy one. As a Python person, my
reflex was to build a single API endpoint: feed it a video, get a subtitled video
back, done. I could have finished that in a weekend. I chose not to. I built the
whole website around it, because the website was the point. The full journey was
the thing I had never taken.

One detail mattered more than I expected. I have an RTX 3090 at home. That GPU let
me run the heavy speech models on hardware I already owned, instead of paying by
the minute for an API. Hold on to that. It comes back.

## The prototype: ten days that worked

The first version was not an app. It was a Python pipeline, and it came together
in about ten days in the middle of August. It went fast, because this was the
kind of work I had done for years.

It grew one piece at a time. Pull the audio out of a video. Split the voices from
the background music, so a loud soundtrack would not confuse the model. Run it
through Whisper, and later WhisperX, for timestamps that lined up with people's
mouths. Send the rough transcript through an LLM to tidy it up. Translate it. Then
burn the clean subtitles back onto the video. I wrapped the whole thing in FastAPI
and gave it a small job queue.

About 4,400 lines of Python, and it worked. I fed it an episode and got back
something I could actually sit and watch. On my own GPU, in minutes, with no
day-long wait. That is the high every builder chases: the moment an idea stops
being an idea and becomes a thing.

But this was the part I already knew how to do. The real challenge, the reason I
had started, was still in front of me.

## The long middle: everything I had never built

This is where it got new, and humbling. To go from "it runs on my machine" to "a
stranger can log in and use it," I started over in a fresh repo. Then I spent two
months building all the machinery I had spent years avoiding.

I started where every app starts: letting people in. I had never built a login
system before, and it humbled me on day one.

Storage was the next wall I hit. My whole site lives on the smallest server
Hostinger sells: one CPU, 4 GB of memory, 40 GB of disk. Real videos would have
swallowed that in an afternoon. There was no way around it. I had to learn how the
cloud stores files, and how to hand them out without leaving the door open to
everyone. The details are in the next post. What matters here is the shape of the
lesson: a tiny disk taught me something I had dodged for years.

That became the rule for everything after it. Build it as cheaply as I possibly
could. Part of that was plain necessity, since I had no budget. Part of it was a
game I came to enjoy: how much real software can you run for almost nothing? That
one question guided nearly every decision I made from then on.

Real videos are big and slow to upload, so the whole flow had to move into the
background. Upload first, then process, while the screen honestly shows progress
instead of spinning forever. I added a real database to remember everything, and
tests to tell me when I broke it. None of it was hard to understand. All of it was
new, and new is slow.

Then came the decisions that have nothing to do with models and everything to do
with running a service. Quotas, so one person could not drain my whole GPU budget
in an afternoon. Tiers, free and standard and premium, with different features at
each level. One of those changes shipped, quietly deleted features it should not
have, got reverted, and was redone properly the next day. The git history
remembers, even when I would rather it forgot.

Then came the boring, necessary armor I had never thought about as an ML person. A
captcha, so bots could not flood the queue. A contact form that did not hand my
email to scrapers. Error tracking, so I heard about crashes before my users did. A
Redis cache, so the dashboard felt instant. A separate GPU box, so the web server
and the heavy work stopped fighting over one machine. Remember the 3090? The local
option stayed in the plan the whole way. I could do the heavy work on hardware I
already owned instead of paying for every minute.

The prototype was 4,400 lines. The finished product crossed 20,000, across three
languages and a handful of services. And here is the lesson burned into me now:
the AI was maybe a fifth of the work, and it was the easy fifth. Everything that
turns a clever model into something a real person can trust with their video was
the other 80 percent. That was the part worth learning.

## How I really used AI

I had promised myself I would find out how far AI could take me. The way I ended
up using it surprised me. For the parts I wanted to truly own, the backend and the
AI pipeline, I never asked the AI to write the code. I asked it to teach me.

Instead of "build me an Express API with login," I would ask it to explain how
Express works. How middleware fits together. How a login token travels through a
request. Then I would read, understand, and write the code myself. That is how I
learned Express. That is how I picked up a dozen web ideas I had skipped for
years: signed URLs, caching, captchas, background jobs. The AI was a patient
teacher, awake at any hour. It was never my ghostwriter.

I did it this way for a reason. I wanted to know every line of my own code. If you
mean to take something all the way to production, truly live, with real users
hitting real edge cases, you cannot be a stranger in your own codebase. A bug does
not care that an AI wrote the line. You are the one awake at 2 a.m., trying to
understand it.

I did let AI write some code directly, where the stakes were low. It built a
throwaway first frontend, just so I had something to click while the backend grew
up. And once, I turned it loose on the whole codebase to hunt for bugs. That paid
off: it found a real race condition, a CORS mistake, and a shutdown that was not
clean. Even then, I made it explain each bug before I accepted the fix.

The honest summary is this. AI made my learning much faster, but it did not do the
learning for me. It was an accelerator, not a shortcut. By the end I had not just
shipped the web layer I always avoided. I understood it. That was the whole point.

## Going live, to silence

In the autumn, I put it online at autovidify.com. It has everything: sign up,
upload a video or paste a link, choose your languages and options, watch the
progress bar move, download clean subtitles. By any fair measure, it is a finished
product.

Nobody came.

Not in a dramatic, crushing way. In a quiet one. The plain truth is that I failed
to market it completely. I am an engineer. I built the thing and then went silent,
which is its own kind of answer. And the subtitle market is crowded to the walls:
free tools, paid tools, tools baked into every big platform. I had built something
real, and the world already had a hundred just like it.

For the record, I was never chasing profit. My hope was small: that someone might
use it and pay just enough to break even. Not a business, just not a hole I poured
money into. Even that did not happen. At one point the AI core was running on a
rented GPU for about $50 a month, serving no one. So I did the only sensible
thing. I built a fallback, so the app could slip past that idle GPU and use a
cheaper pay-as-you-go service instead. I was engineering my way around the cost of
being ignored.

Then the commits stopped. For about seven months, the repo sat perfectly still.
The app stayed online, served no one, and waited.

I will not pretend that felt good. There is a particular, lonely feeling in
finishing something polished and complete and watching it matter to no one. If you
have ever pushed a side project out into an internet that simply shrugged, you
know the exact silence I mean.

## What I decided to do

This is where the story turns, and where I made my peace.

I started for three reasons, and all three came true. I wanted subtitles for my
dramas, and now I make them on a GPU in my own home, with no waiting. I wanted to
live the full life of a web app, the whole machine I had skipped across my entire
ML career, and I did, every slow and eye-opening step of it. And I wanted to know
what building with AI tools really feels like, and now I do, with real detail
instead of hype.

By that scorecard, this was never a failure. The only thing it failed at was the
one goal I bolted on late: becoming a business, in a market that did not want
another option. That is not a tragedy. It is just information.

So instead of letting it rot as a private monument to a market I misjudged, I am
doing two things. First, I am open-sourcing all of it. The crowded market that
makes it a poor business makes it a fine gift. An ML engineer curious about real
web architecture, or a web developer curious about an AI pipeline, can read a
complete, deployed, three-service app instead of one more to-do example. Second, I
am writing it down: this post, and two technical deep-dives to come. One on how
the parts fit together, and one on the AI itself.

A product nobody used becomes a story plenty of people can learn from. That is a
trade I am glad to make.

If you have ever poured months into something the world ignored, build it anyway.
You do not always get the users. You always get the lessons. And sometimes the
lessons are the part worth keeping.

*Next: the architecture. Three services in three languages, how they talk to each
other, the pipeline step by step, and why a gaming GPU in my house turned into a
real infrastructure decision.*

---

**This is part 1 of a three-part series. Keep reading:**

- Part 2: [How the Subtitle Generator Actually Works](/blog/architecture)
- Part 3: [How I Got Good Subtitles Out of Cheap AI Models](/blog/cheap-ai-pipeline)

The whole project is open source (MIT) on GitHub: [talhaanwarch/Video-Subtitles](https://github.com/talhaanwarch/Video-Subtitles).
