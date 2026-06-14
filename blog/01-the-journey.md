---
title: "I Built a Full SaaS Nobody Used — and I'd Do It Again"
description: "Nine months building an AI subtitle generator: the prototype high, the slog of turning it into a real product, going live to silence, and why I'm open-sourcing it instead of mourning it."
date: 2026-06-14
tags: [saas, ai, indie-hacking, side-project, whisper]
draft: true
---

It started with Turkish dramas.

I don't speak a word of Turkish, but I'm hopelessly hooked on the shows. The
problem is the subtitles — when they exist at all, they're often late, clumsy,
or just plain wrong. One evening, squinting at a machine translation that turned
a tense confrontation into something accidentally hilarious, I had the thought
every developer eventually has about something in their life: *I could just build
this myself.*

That thought is how most side projects begin. This is the story of where it
went — through a fast, giddy prototype, two months of turning that prototype
into a real product, a quiet launch, seven months of silence, and a decision I'm
genuinely happy about. It's not a success story in the way the internet usually
means it. I think it's a better one.

## Why I actually did it

If I'm honest, the Turkish dramas were the *spark*, but there were two other
things feeding the fire.

The first: I wanted to live the **entire** lifecycle of a web app, not the
tutorial version. I'd built plenty of things that worked on my laptop. I had
never taken something all the way — authentication, a real database, file
storage, background processing, deployment, monitoring, the unglamorous middle
where most of the actual engineering hides. I wanted to feel all of it.

The second: I wanted to find out, with my own hands, **what AI can really do** —
both inside a product and as a way of building one. The product would lean on
LLMs to clean up and translate transcripts. And I'd build the whole thing
alongside AI coding agents, to see how far that could actually take me.

There was one more practical thing that quietly shaped every decision later: I
have an RTX 3090 sitting in a box at home. That GPU meant I could run the heavy
speech-to-text models on hardware I already owned instead of paying per-minute
for an API. Keep that detail in mind — it comes back.

## The prototype: ten days of pure momentum

The first version wasn't an app. It was a Python pipeline, and it came together
in about ten days in mid-August — the kind of stretch where the code seems to
write itself because you actually *want* the thing at the end.

Piece by piece it grew: pull the audio out of a video, separate the voices from
the background music so the transcription wouldn't choke on a dramatic
soundtrack, run it through Whisper (and then WhisperX, for timestamps that
actually lined up with people's mouths), pass the messy transcript through an LLM
to tidy it up, translate it, and finally burn clean subtitles back onto the
video. I wrapped it in FastAPI and gave it a little job queue.

It was about 4,400 lines of Python, and it *worked*. I fed it an episode and got
back something genuinely watchable. That's the high every builder chases — the
moment the idea stops being an idea.

What I didn't appreciate yet was that I'd done the fun 20%. The other 80% was
waiting.

## The long middle: turning a script into a product

Here's the part nobody puts in the demo video. To go from "works on my machine"
to "a stranger could use this," I started over in a fresh repo and spent the next
two months building everything that *isn't* the cool AI part.

People needed accounts, so: authentication. Files had to live somewhere that
wasn't my hard drive, so: S3, with signed URLs so links couldn't be passed
around forever. Uploads of real videos are big and slow, so the whole flow had
to go asynchronous — upload, then process in the background, with the interface
honestly reporting progress instead of just spinning. I added a proper database
to remember everything, and tests so I'd know when I broke it.

Then came the product decisions that have nothing to do with code being elegant
and everything to do with code being a *business*. Quotas, so one person couldn't
burn my entire GPU budget in an afternoon. Tiers — free, standard, premium — with
different features unlocked at each level. (One of these changes shipped, quietly
deleted features it shouldn't have, got reverted, and got redone properly the
next day. The git history remembers, even when I'd rather it didn't.)

And then the truly unglamorous hardening: a captcha so bots didn't flood the
queue, a contact form that didn't leak my email to scrapers, error tracking so
I'd hear about crashes before my users did, caching so the dashboard felt
instant, a separate GPU box so the web server and the heavy lifting weren't
fighting over the same machine. Remember that 3090? The local path stayed in the
design the whole way — I could process on my own hardware instead of paying for
every minute, which quietly changed the entire cost model.

The prototype was 4,400 lines. The product crossed 20,000, across three
languages and a small fleet of services. And the lesson that's now tattooed on
my brain: **almost none of that growth was the thing I set out to build.** It was
all the scaffolding that turns a clever demo into something a real person can
actually trust with their video.

## Building it with AI looking over my shoulder

I'd promised myself I'd test what AI could do, so I built most of this with
coding agents as collaborators. The honest verdict: genuinely impressive, not
magic.

They were great at the things that are tedious but well-understood — wiring up a
whole feature end to end, refactoring the Python app from synchronous to
asynchronous, generating that throwaway first frontend so I had *something* to
click on while the backend matured. At one point I pointed an agent at the
codebase purely to hunt for bugs, and it surfaced real ones: a concurrency race,
a CORS misconfiguration, a shutdown that wasn't graceful. Things I'd have found
eventually, in production, the hard way.

Where they needed a human was judgment — the difference between "this compiles
and looks plausible" and "this is actually what the product should do." The tier
feature that deleted things it shouldn't have? An agent wrote it. A human had to
notice, revert, and explain what *should* have happened. AI moved me fast; it
didn't move me in the right direction on its own.

## Going live, to silence

In the autumn I put it online. It's at autovidify.com. It has everything — sign
up, upload a video or paste a link, pick your languages and options, watch the
progress bar, download clean subtitles. It is, by any reasonable measure, a
finished product.

Nobody came.

Not in the dramatic, crushing way. In the quiet way. The subtitle market is
brutally saturated — there are free tools, paid tools, tools baked into every
major platform. I had built a real thing, and the world already had plenty of
real things exactly like it. I never seriously marketed it, partly because some
part of me already knew.

And so the commits stopped. For about seven months, the repository sat perfectly
still. The app stayed up, served no one, and waited.

I won't pretend that felt good. There's a specific, lonely flavor to finishing
something complete and polished and watching it matter to no one. If you've
shipped a side project into an indifferent internet, you know exactly the silence
I mean.

## What I decided to do with it

Here's where the story turns, and where I've made my peace.

I went into this for three reasons. I wanted to live the full lifecycle of a web
app — and I did, every messy stage of it. I wanted to know what building with AI
really felt like — and now I do, with specifics instead of hype. And I wanted
subtitles for my Turkish dramas — and I have them, generated on a GPU in my own
home.

By those measures, the project was never a failure. The only thing it failed at
was the one goal I'd quietly bolted on near the end — becoming a business — in a
market that didn't need one more option. That's not a tragedy. That's just
information.

So instead of letting it rot as a private monument to a market I misjudged, I'm
doing two things. I'm **open-sourcing the whole thing** — the saturated market
that makes it a bad business makes it a perfectly good *gift*. Someone learning
full-stack development can read a complete, real, deployed application instead of
another to-do app. And I'm **writing it all down** — this post, and a technical
deep-dive into how the three services actually fit together, coming next.

A product nobody used becomes a story plenty of people can learn from. That's a
trade I'm happy to make.

If you've ever poured months into something the world shrugged at — build it
anyway. You don't always get the users. You always get the lessons, and
sometimes those are the part worth keeping.

*Next up: the architecture deep-dive — three services in three languages, how
they talk to each other, the AI pipeline step by step, and why a gaming GPU in
my house ended up being a real infrastructure decision.*
