---
title: "How I Got Good Subtitles Out of Cheap AI Models"
description: "The ML engineering behind the subtitle pipeline, built by someone who hates spending money: why I cut everything into pieces, how I stop cheap LLMs from breaking subtitle timing, and how to get good results from cheap models."
date: 2026-06-14
tags: [machine-learning, whisper, asr, llm, cost-optimization, subtitles]
draft: true
series: "Building an AI Subtitle Generator"
---

The first two posts covered why I built an AI subtitle generator, and how the
system fits together. This post is the part I am most qualified to write: the
machine learning inside it.

By now the obsession behind the project should feel familiar. A cheap VPS. A
borrowed GPU. Fallbacks built to dodge idle costs. Run the whole thing for as
close to nothing as possible. This post is that obsession turned up to its
loudest, because the AI is where the money most wants to go.

The setup is simple. I am an ML engineer. I could have reached for the biggest,
best models and gotten lovely results. I chose not to. The whole pipeline obeys
one rule: squeeze good-enough results out of cheap models. Almost every
interesting decision here is a way to avoid spending money.

So this is not a post about how powerful AI is. It is a post about how little you
can spend, if you are willing to engineer around the weak spots. Let me show you.

## The real problem: words in time

People imagine auto-subtitling is just "run speech-to-text, done." The real hard
part, the part that ate most of my time, is matching words to time the way a
person actually speaks. A subtitle is not only what was said. It is what was said,
exactly when, broken into pieces that appear and vanish at the right moment. Get
the timing wrong and the whole thing feels broken, even when every word is
correct.

Everything below serves that one goal.

## Why you cannot just "send it to the AI"

The naive pipeline is simple: send the audio to a speech model, send the
transcript to an LLM to clean and translate, done. Both halves fall apart the
moment you feed them real content.

You cannot hand a whole hour of audio to a speech model at once. It is too long.
It has to be cut into pieces. Fair enough, that one is expected.

But you also cannot hand a whole transcript to an LLM in one go. I learned that
the hard way. Give a long transcript to an LLM and ask it to clean or translate
the lot, and it starts to hallucinate. It invents lines, drops others, and wanders
off. The cheaper the model, the worse it gets, and cheap models were the only ones
I was willing to pay for.

So the answer to both problems is the same: cut everything into small pieces. And
that single, money-saving choice is the root of every other problem in the
pipeline.

## Step 1: the speech model, tuned against real output

For transcription I use **faster-whisper**, running on the RTX 3090 in my house.
The prototype began on WhisperX, which I mentioned in the first post. I moved to
faster-whisper for production because it is quicker and kinder to GPU memory on the
long, hour-plus episodes I feed it. Plain Whisper would happily swallow all 24 GB
of the 3090 on a full-length file. (The [architecture post](/blog/architecture) covers how
transcription can also fall back to Groq or AssemblyAI. This post is about how the
model behaves.)

I run it hard for accuracy: a high beam size, several candidates, a tuned
voice-detection filter, temperature fallbacks. How did I land on those settings?
By tuning against real output. There is no labeled correct transcript for an
episode, so a formal benchmark would only chase a number that misses what I care
about. Instead I tuned against the real transcripts: run a clip, read the result,
nudge a setting, repeat. For this problem, that is the test that counts. On the
3090, transcription takes about as long as the video itself, an hour of video for
roughly an hour of work. That number mattered, because it meant the tool could
finally replace the day-long wait from the first post. And it does.

## Step 2: the music problem

All that tuning only helps if the audio going in is clean. And the loudest enemy
of clean audio is, well, loud music. Turkish historical dramas come with enormous
soundtracks, and when the music swells, the speech model starts to mishear. So
before transcription, I can run vocal separation: a model that pulls the voices
away from the backing track, so the speech model hears mostly speech.

Does it help? Yes, up to a point. It is not magic, but it clearly tidies up the
noisy stretches. And here is the honest headline on quality: content without music
transcribes beautifully. Content drowning in music is where the mistakes live.

## Step 3: turning words into readable subtitle lines

Once the audio is clean and transcribed, faster-whisper hands me word-level
timestamps. That is the raw material for the timing problem. But a pile of timed
words is not subtitles. A subtitle is a short, sentence-like piece, sized to be
read on screen. So I wrote a small set of rules to group words into lines.

This is one of my favorite practical corners of the code. The rules decide where
one subtitle ends and the next begins. For example:

- break on a pause longer than about 0.6 seconds,
- never let a line run past about 4.5 seconds or about 50 characters,
- never make a line shorter than about 0.9 seconds,
- respect sentence-ending punctuation, with a per-language table for 50+
  languages, because a full stop in Hindi (`।`), Arabic (`۔`), or Chinese (`。`)
  is not a plain dot.

Where did those numbers come from? The same place as the model settings: I tuned
them by watching. There is no metric for subtitles that feel right on screen. So I
transcribed episodes, watched how the lines landed, and adjusted the numbers until
they matched the reading rhythm I wanted. The code calls this the reference style.
They are rules of thumb, checked by the only test that captures quality here:
watching them. And they work surprisingly well.

The rules also sweep up the speech model's junk. They throw out words with
impossible lengths (a single word that lasts 10 seconds is not speech, it is an
error) and merge tiny fragments into their neighbors.

## Step 4: cheap LLMs without the chaos

Now the part that looks expensive, done on the cheap. To enhance (fix the speech
model's mistakes) and to translate, I send the cut-up transcript to a cheap LLM,
on purpose, not a top-tier one. And cheap LLMs, asked to rewrite structured data,
love to misbehave. They merge two pieces into one. They split one into two. They
quietly drop a piece. Each of those wrecks the timing I worked so hard to get
right, because a single dropped piece shoves every subtitle after it out of place.

So I built a small defense around the LLM call:

1. **Batch** the pieces into small groups by token count. Small batches leave less
   room to hallucinate, and they cost less per call.
2. **Demand a one-to-one result.** The prompt insists, in capital letters, that it
   return exactly the same number of pieces. No merging, no splitting, no skipping.
3. **Check the count.** If the LLM returns the wrong number of pieces, I raise an
   error and retry, with backoff, up to three times.
4. **Never trust its timestamps.** This is the key move. I keep only the LLM's
   text and put the original timestamps back. The model may fix words. It may never
   touch time.
5. **Fail safe.** If it still returns the wrong count after the retries, I keep the
   original piece untouched. A slightly rough line beats a broken timeline.

That stack of defenses is what makes a cheap model behave like a reliable one.

## Step 5: one summary to keep things consistent

Cutting the transcript to save money creates a fresh problem. Each little batch is
processed alone, with no idea what the rest of the video is about. So the LLM might
translate a character's name one way in batch 3 and another way in batch 9, or
fumble a term it would have nailed with a little context.

The fix is cheap and effective. I generate one summary of the whole transcript,
once, and feed it as context into every batch. Now each batch, however small,
knows the overall subject, the names, the terms. I get consistency across the
entire video for the price of a single extra LLM call, instead of stuffing full
context into every request. Once again, the cost decision, cutting into batches,
created the problem, and a cheaper trick, summarize once, solved it.

## How far the cost saving goes

If you still doubt how deeply this project is driven by saving money, here is one
last example. At one point I tried swapping the JSON I send to the LLM for
**TOON**, a compact format that carries the same data in fewer tokens (it is in
[PR #87](https://github.com/talhaanwarch/Video-Subtitles/pull/87)). Fewer tokens,
smaller bill. That is the level I was operating at: rewriting the data format
itself to shave a few cents off each call. I am, happily, obsessed.

## The honest verdict

So how good is the result? I will give you the answer I would give a friend. It is
not perfect, but you can follow what is happening in a movie very well. For content
without heavy music, it is genuinely excellent. For a music-soaked drama, it trips
on a line now and then. And still, it does the one thing I built it for: it lets me
stop waiting a whole day for someone else's subtitles.

Here is the lesson I want you to walk away with. The interesting ML engineering was
almost never "pick a better model." It was the opposite. Assume the cheapest model
you can stand, then engineer hard around its weak spots. Cut the input to dodge
hallucination. Check the output to survive sloppiness. Restore the timestamps to
protect the timing. Summarize once to stay consistent. Re-encode the data to save
tokens. Constraints drove every one of those choices, and constraints are where
the real learning lives.

And that is the whole story: the why, the build, and the AI inside it. The project
is open source now. It did not find users as a product, but maybe it is more useful
as a gift. So if you are building anything that runs expensive models on a budget,
take whatever parts help. That is exactly what I hoped someone would do with it.

---

**Part 3 of a three-part series. Start from the beginning:**

- Part 1: [I Built a Full SaaS Nobody Used](/blog/the-journey)
- Part 2: [How the Subtitle Generator Actually Works](/blog/architecture)

The whole project is open source (MIT) on GitHub: [talhaanwarch/Video-Subtitles](https://github.com/talhaanwarch/Video-Subtitles).
