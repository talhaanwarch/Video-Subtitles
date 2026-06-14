---
title: "How I Got Good Subtitles Out of Cheap AI Models"
description: "The ML engineering behind the subtitle pipeline, built by someone who hates spending money: why I cut everything into pieces, how I stop cheap LLMs from breaking subtitle timing, and how to get good results from cheap models."
date: 2026-06-14
tags: [machine-learning, whisper, asr, llm, cost-optimization, subtitles]
draft: true
series: "Building an AI Subtitle Generator"
---

The first two posts covered *why* I built an AI subtitle generator, and *how the
system fits together*. This post is the part I am most qualified to write: the
machine learning inside it.

By now, the main idea of the project should be familiar. A cheap VPS. A borrowed
GPU. Fallbacks to avoid paying for idle time. Run it all for as close to nothing
as possible. This post is that same idea pushed to the limit, because the AI is
where the money really wants to go.

The framing is simple. I am an ML engineer. I could have used the biggest, best
models and gotten great results. I chose not to. The whole pipeline follows one
rule: get good-enough results from cheap models. Almost every interesting decision
here is a way to avoid spending money.

So this is not a "look how powerful AI is" post. It is a "look how little you can
spend if you engineer around the weak spots" post. Let me show you.

## The real problem: words in time

People think auto-subtitling is just "run speech-to-text, done." The real hard
part, the thing I spent the most time on, is matching words to time the way a
person actually speaks. A subtitle is not just *what* was said. It is *what* was
said, *exactly when*, broken into pieces that appear and disappear at the right
moment. Get the timing wrong and the whole thing feels broken, even if every word
is correct.

Everything below serves that one goal.

## Why you cannot just "send it to the AI"

The simple version of the pipeline is: send the audio to a speech model, send the
transcript to an LLM to clean up and translate, done. Both halves break right away
on real content.

You cannot send a whole hour of audio to the speech model at once. It is too long.
It has to be cut into pieces. Fine, that is expected.

But you also cannot send the whole transcript to an LLM in one go. I learned this
the hard way. Give a long transcript to an LLM and ask it to clean or translate
the whole thing, and it starts to hallucinate. It invents lines, drops others, and
drifts off. This is worse with cheap models, and cheap models were the only ones I
was willing to pay for.

So the answer to both problems is the same: cut everything into small pieces. And
that one cost-driven choice creates every other problem in the pipeline.

## Step 1: the speech model, tuned against real output

For transcription I use **faster-whisper**, running on my RTX 3090 at home. The
prototype started on WhisperX (I mentioned it in the first post). I switched to
faster-whisper for production because it is faster and uses less GPU memory on the
long, one-hour-plus episodes I feed it. Plain Whisper would happily use all 24 GB
of the 3090 on a full-length file. (The [architecture post](#) covers how
transcription can also fall back to Groq or AssemblyAI. This post is about how the
model behaves.)

I run it hard for accuracy: a high beam size, several candidates, a tuned
voice-detection filter, and temperature fallbacks. How did I pick those settings?
By tuning against real output. There is no labeled "correct transcript" for an
episode, so a formal benchmark would only optimize a number that does not match
what I care about. Instead I tuned against the real transcripts: run a clip, read
the result, change a setting, repeat. For this problem, that is the test that
matters. On my 3090, transcription takes about as long as the video itself: one
hour of video, about one hour of work. That number mattered, because it meant the
tool could actually replace the 24-hour wait from the first post. And it does.

## Step 2: the music problem

All that tuning only helps if the audio going in is clean. And the biggest enemy
of clean audio is loud music. Turkish historical dramas have huge soundtracks, and
when the music rises, the speech model starts to mishear. So before transcription,
I can run vocal separation: a model that splits the voices from the background
music, so the speech model hears mostly speech.

Does it help? Yes, to a point. It is not magic, but it clearly cleans up the noisy
parts. And here is the honest headline on quality: content without music
transcribes very well. Content with loud music is where the mistakes live.

## Step 3: turning words into readable subtitle lines

Once the audio is clean and transcribed, faster-whisper gives me word-level
timestamps. That is the raw material for the timing problem. But word-level data
is not subtitles. A subtitle is a short, sentence-like piece, sized to be read on
screen. So I wrote a small set of rules to group words into lines.

This is one of my favorite practical parts of the code. The rules decide where one
subtitle ends and the next begins. For example:

- break on a pause longer than about 0.6 seconds,
- never let a line run past about 4.5 seconds or about 50 characters,
- never make a line shorter than about 0.9 seconds,
- respect sentence-ending punctuation, with a per-language table for 50+
  languages, because a full stop in Hindi (`।`), Arabic (`۔`), or Chinese (`。`)
  is not a `.`.

Where did those numbers come from? The same way as the model settings: I tuned
them by watching. There is no metric for "subtitles that feel right on screen." So
I transcribed episodes, watched how the lines landed, and adjusted the numbers
until they matched the reading rhythm I wanted. The code calls this the "reference
style." These are rules of thumb, checked by the only test that captures quality
here: watching them. They work surprisingly well.

The rules also clean up speech-model junk. They drop "words" with impossible
lengths (a 10-second single word is not speech, it is an error) and merge tiny
fragments into their neighbors.

## Step 4: cheap LLMs without the chaos

Now the part that looks expensive, done cheaply. To enhance (fix speech errors)
and translate, I send the cut-up transcript to a cheap LLM, on purpose, not a
top-tier one. And cheap LLMs, asked to rewrite structured data, love to misbehave.
They merge two pieces into one. They split one into two. They quietly drop a
piece. Each of these wrecks the timing I worked so hard to get right. A dropped
piece shifts every subtitle after it.

So I built a small defense around the LLM call:

1. **Batch** the pieces into small groups by token count. Small batches leave less
   room to hallucinate, and they are cheaper per call.
2. **Demand a 1-to-1 result.** The prompt says, in capital letters, that it must
   return exactly the same number of pieces. No merging, splitting, or skipping.
3. **Check the count.** If the LLM returns the wrong number of pieces, I raise an
   error and retry, with backoff, up to three times.
4. **Never trust its timestamps.** This is the key move. I keep only the LLM's
   *text* and put the original timestamps back. The model is allowed to fix words.
   It is never allowed to touch time.
5. **Fail safe.** If it still returns the wrong count after the retries, I keep the
   original piece unchanged. A slightly rough line is better than broken timing.

That layered defense is what makes a cheap model behave like a reliable one.

## Step 5: one summary to keep things consistent

Cutting the transcript to save money creates a new problem. Each small batch is
processed on its own, with no idea what the rest of the video is about. So the LLM
might translate a character's name one way in batch 3 and a different way in batch
9, or guess a term wrong that it would have known with context.

The fix is cheap and effective. I generate one summary of the whole transcript,
once, and then add it as context to every batch. Now each batch, however small,
knows the overall subject, the names, and the terms. I get consistency across the
whole video for the price of one extra LLM call, instead of stuffing full context
into every request. Again, the cost decision (cutting into batches) created the
problem, and a cheaper trick (summarize once) solved it.

## How far the cost saving goes

If you still doubt how much this project is driven by saving money, here is one
more example. At one point I tried replacing the JSON I send to the LLM with
**TOON**, a compact format that holds the same data in fewer tokens (it is in [PR
#87](https://github.com/talhaanwarch/Video-Subtitles/pull/87)). Fewer tokens, a
smaller bill. That is the level I was working at: changing the data format itself
to save a few cents per call. I am, happily, obsessed.

## The honest verdict

So how good is the result? I will give you the same answer I would give a friend.
It is not perfect, but you can follow what is happening in a movie very well. For
content without heavy music, it is genuinely excellent. For a music-heavy drama,
it sometimes gets a line wrong. And yet it still does the one thing I built it
for: it lets me stop waiting a full day for someone else's subtitles.

Here is the lesson I want you to take away. The interesting ML engineering was
almost never "pick a better model." It was the opposite. Assume the cheapest model
you can accept, then engineer hard around its weak spots. Cut the input to avoid
hallucination. Check the output to survive sloppiness. Restore the timestamps to
protect the timing. Summarize once to keep things consistent. Re-encode the data
to save tokens. Constraints drove every one of those choices, and constraints are
where the real learning lives.

And that is the whole story: the why, the build, and the AI inside it. The whole
project is open source now. It did not find users as a product, but maybe it is
more useful as a gift. So if you are building anything that runs expensive models
on a budget, take whatever parts help. That is exactly what I hoped someone would
do with it.
