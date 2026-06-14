---
title: "How I Got Good Subtitles Out of Cheap AI Models"
description: "The ML engineering behind an auto-subtitle pipeline built by someone allergic to spending money: segmentation, summary-as-context, the segment-alignment war, and getting watchable results from affordable models."
date: 2026-06-14
tags: [machine-learning, whisper, asr, llm, cost-optimization, subtitles]
draft: true
series: "Building an AI Subtitle Generator"
---

The first two posts in this series covered *why* I built an AI subtitle
generator and *how the system is wired together*. This one is the part I'm
actually qualified to write: the **machine learning** inside it.

And by now the obsession driving the whole project should be familiar: a cheap
VPS, a borrowed GPU, fallbacks built to dodge idle costs — run it all for as
close to nothing as possible. This post is that instinct turned all the way up,
because the AI is where the money most wants to go.

The framing is simple. I'm an ML engineer — I could have thrown the biggest, best
models at this and gotten great results. I deliberately didn't. The whole
pipeline follows one rule: **get good-enough results out of cheap models.**
Almost every interesting decision here is a workaround for *not spending money*.

So this isn't a "look how powerful AI is" post. It's a "look how little you can
spend if you're willing to engineer around the models' weaknesses" post. Let me
show you.

## The real problem: words in time

People think auto-subtitling is "run speech-to-text, done." The actual hard part
— the thing I spent the most time on — is **aligning words to time the way a
person actually speaks.** Subtitles aren't just *what* was said; they're *what*
was said *exactly when*, broken into chunks that appear and disappear at the
right moments. Get the timing wrong and the whole thing feels broken, even if
every word is correct.

Everything below is, one way or another, in service of that.

## Why you can't just "send it to the AI"

The naive pipeline is: send the audio to an ASR model, send the transcript to an
LLM to clean up and translate, done. Both halves of that break immediately on
real content.

**You can't send a whole hour of audio to ASR at once.** It's too long; it needs
to be segmented. Fine — that's expected.

**But you also can't send the whole transcript to an LLM in one shot.** I learned
this the hard way: feed a long transcript to an LLM and ask it to clean or
translate the whole thing, and *it starts hallucinating* — inventing lines,
dropping others, drifting off. Especially the affordable models, which — see
above — are the only ones I was willing to pay for.

So the answer to both problems is the same: **segmentation and batching.** Cut
everything into small pieces. And that single cost-driven decision creates every
other challenge in the pipeline.

## Step 1: ASR, tuned against real output

For transcription I use **faster-whisper** running locally on my RTX 3090. The
prototype started out on WhisperX (mentioned in the first post); I switched to
faster-whisper for production because it's quicker and easier on VRAM with the
long, 1-hour-plus episodes I throw at it — vanilla Whisper would happily eat all
24 GB of the 3090 on a feature-length file. (The [architecture post](#) covers
how transcription can also fall back to Groq or AssemblyAI; this post is about the
model behavior itself.)

I run it aggressively for accuracy — high beam size, multiple candidates, a tuned
voice-activity-detection filter, temperature fallbacks. How did I land on those
settings? **Iterative tuning against real output.** There's no labeled ground
truth for "a good transcript of this episode," so a formal benchmark would have
meant optimizing a number that doesn't capture what I actually cared about. I
tuned against the real transcripts instead — run a clip, read the output, adjust
a parameter, repeat — because for this problem that *is* the evaluation that
matters. On my 3090, transcribing roughly tracks real time: a one-hour episode
takes about an hour. That was the number that mattered, because it meant the tool
could actually *replace the 24-hour wait* I described in the first post — and it
does.

## Step 2: the music problem

All that tuning only helps if the audio going in is clean — and the biggest enemy
of clean audio is **loud music.** Turkish historical dramas have *epic*
soundtracks, and when the music swells, the ASR starts mishearing. So before
transcription I optionally run **vocal separation** — a model that splits the
vocals from the backing track, so the ASR hears mostly speech.

Does it help? Yes — to an extent. It's not magic, but it meaningfully cleans up
the noisy stretches. And the honest headline on quality: **content without music
transcribes very well**; content *with* loud music is where the imperfections
live.

## Step 3: turning words into readable subtitle lines

Once the audio is clean and transcribed, faster-whisper hands me **word-level
timestamps** — the raw material for the timing problem. But word-level data isn't
subtitles. A subtitle is a *sentence-ish chunk* sized to be readable on screen,
so I wrote a heuristic to group those words into lines.

This is one of my favorite pragmatic parts of the codebase. The
`words_to_sentences` function decides where one subtitle ends and the next
begins, using rules like:

- break on a pause longer than ~0.6 seconds,
- never let a line run past ~4.5 seconds or ~50 characters,
- never make a line shorter than ~0.9 seconds,
- respect sentence-ending punctuation — with a per-language punctuation table for
  50+ languages, because a full stop in Hindi (`।`), Arabic (`۔`), or Chinese
  (`。`) isn't a `.`.

Where did those numbers come from? The same way as the ASR settings: I tuned
them perceptually. There's no metric for "subtitles that feel right on screen,"
so I transcribed episodes, watched how the lines landed, and adjusted the
thresholds until they matched the reading rhythm I wanted — what the code calls
the "reference style." Heuristics, validated by the only evaluation that actually
captures quality here: watching them. It works surprisingly well.

It also defends against ASR garbage — it filters out "words" with impossible
durations (a 10-second single word is an artifact, not speech) and merges
stubby fragments into their neighbors.

## Step 4: cheap LLMs without the chaos (the alignment war)

Now the expensive-looking part done cheaply. To enhance (fix ASR errors) and
translate, I send the segmented transcript to an **affordable LLM** — not a
flagship one, on purpose. And affordable LLMs, asked to rewrite structured data,
*love* to misbehave: they merge two segments into one, split one into two, or
quietly drop a segment. Each of those wrecks the timing I worked so hard to get
right — a dropped segment shifts every subtitle after it.

So I built a small war machine around the LLM call:

1. **Batch** segments into small token-bounded groups (small batches = less room
   to hallucinate, and cheaper per call).
2. **Demand 1-to-1 output** — the prompt screams, in all caps, that it must
   return *exactly* the same number of segments, never merging, splitting, or
   skipping.
3. **Verify the count.** If the LLM returns the wrong number of segments, I raise
   an error and **retry** (with backoff) up to three times.
4. **Never trust its timestamps.** This is the key move: I keep only the LLM's
   *text* and **re-impose the original timestamps from the ASR.** The model is
   allowed to fix words; it is never allowed to touch time.
5. **Fail safe.** If it still can't return the right count after retries, I fall
   back to the original segment unchanged. A slightly rough line beats a broken
   timeline.

That layered defense is what makes a cheap model behave like a reliable one.

## Step 5: one summary to keep it all consistent

Batching to save money creates a new problem: each little batch is processed in
isolation, with no idea what the rest of the video is about. So the LLM might
translate a character's name one way in batch 3 and a different way in batch 9,
or guess wrong on a domain term it would've nailed with context.

The fix is cheap and effective: **generate a single summary of the whole
transcript once, then inject it as context into every batch.** Now each batch,
however small, knows the overall subject, the names, the terminology. Consistency
across the whole video, paid for with one extra LLM call instead of stuffing full
context into every request. Again: the *cost* decision (batching) created the
problem, and a *cheaper* trick (summarize once) solved it.

## How far the cost obsession goes

If you still doubt how much this project is driven by saving money: at one point I
tried replacing the JSON I send to the LLM with **TOON** — a compact,
token-efficient data format designed to express the same structure in fewer
tokens (it's in [PR #87](https://github.com/talhaanwarch/Video-Subtitles/pull/87)).
Fewer tokens, lower bill. That's the level we're operating at — re-encoding the
data format itself to shave cents off each call. I am, cheerfully, obsessed.

## The honest verdict

So how good is the result? I'll give you the same answer I'd give a friend:
**it's not 100% perfect, but you can understand what's going on in a movie very
well.** For content without heavy music it's genuinely excellent. For a
soundtrack-heavy drama it occasionally fumbles a line — and yet it still did the
one thing I built it for: it let me stop waiting a full day for someone else's
subtitles.

And here's the takeaway I actually want you to leave with. The interesting ML
engineering here was almost never "pick a better model." It was the opposite:
*assume the cheapest model you can tolerate, then engineer relentlessly around
its weaknesses* — segment to dodge hallucination, validate to survive sloppiness,
re-impose timestamps to protect timing, summarize once to keep consistency,
re-encode the payload to save tokens. Constraints made every one of those
decisions, and constraints are where the real learning lives.

And that's the whole thing — the why, the build, and the AI inside it. The whole
project is open source now. It didn't find users as a product; maybe it's more
useful as a gift. So if you're building anything that runs expensive models on a
budget, take whatever parts help — that's exactly what I hoped someone would do
with it.
