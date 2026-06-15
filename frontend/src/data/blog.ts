export interface BlogPost {
  slug: string;
  title: string;
  date: string;
  author: string;
  tags: string[];
  excerpt: string;
  content: string;
}

export const blogPosts: BlogPost[] = [
  {
    slug: 'building-ai-subtitle-pipeline',
    title: 'Building an AI Subtitle Pipeline: From Whisper to Production',
    date: '2025-09-06',
    author: 'Talha Anwar',
    tags: ['AI', 'Whisper', 'FastAPI', 'Architecture'],
    excerpt: 'How I built a full-stack AI subtitle generation system using Whisper, LLMs, and a multi-service architecture — all running on Docker.',
    content: `
## The Problem

I wanted to build subtitles for videos automatically. Not just basic transcription — I wanted:
- Whisper-based speech-to-text
- LLM enhancement (fix grammar, add punctuation, improve readability)
- Multi-language translation
- Vocal separation for cleaner transcription
- A clean web UI to upload and manage everything

## Architecture

The system runs as 4 Docker services:

- **Python AI Core** (FastAPI) — handles the heavy lifting: audio extraction, vocal separation, Whisper transcription, LLM enhancement, translation, and subtitle rendering
- **Node.js Backend** (Express + TypeScript) — API server for auth, uploads, progress tracking, orchestration
- **React Frontend** (Vite + Tailwind) — the UI layer
- **Redis** — caching and job queues

\`\`\`
React Frontend → Node.js Backend → Python AI Core
                                      ↓
                              Whisper + LLM APIs
                                      ↓
                              S3 Storage (videos + artifacts)
\`\`\`

## The AI Pipeline

The processing pipeline runs in stages:

1. **Download & Extract Audio** — FFmpeg strips audio from video
2. **Vocal Separation** (optional) — separates vocals from background music using audio-separator
3. **Transcription** — Whisper models (base/small/medium) or cloud APIs (AssemblyAI, Groq)
4. **LLM Enhancement** — sends raw transcript to GPT/Gemini for grammar fixes and readability
5. **Translation** — translate to 50+ languages
6. **Subtitle Rendering** — generate SRT/ASS files with language-specific fonts
7. **Video Generation** — burn subtitles into video or embed as soft subs
8. **Upload & Cleanup** — store artifacts in S3, clean temp files

## Challenges

**Vocal separation was the hardest part.** The audio-separator library needs specific model weights and can eat through GPU memory. I ended up making it optional and running it only when needed.

**Multi-ASR backend support.** Whisper works great locally, but for faster processing I added AssemblyAI and Groq as cloud alternatives. Each has different API shapes and error handling. The key was abstracting behind a common interface.

**Font rendering across languages.** Different scripts (Arabic, Chinese, Hindi, Japanese) need different fonts. I built a language-to-font mapping system that picks the right font per subtitle line.

## Tech Stack

| Layer | Tech |
|-------|------|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui |
| Backend | Node.js, Express, Prisma ORM, Supabase Auth |
| AI Core | Python, FastAPI, Faster-Whisper, FFmpeg |
| Storage | AWS S3 with signed URLs |
| Database | PostgreSQL (Supabase) |
| Infra | Docker Compose, Redis |

## What I'd Do Differently

1. Start with the API layer earlier. I spent too much time on the Python pipeline before having a working upload flow.
2. Use a proper job queue from day one (BullMQ instead of polling).
3. Add monitoring (Sentry) sooner — it caught issues I never would have found.

The full source is available on GitHub. Feel free to open issues or contribute.
    `
  },
  {
    slug: 'fullstack-web-dev-lifecycle',
    title: 'What I Learned Going Through the Full Web Dev Lifecycle',
    date: '2025-11-15',
    author: 'Talha Anwar',
    tags: ['Web Development', 'Lessons', 'Career'],
    excerpt: 'Building a real app from August to November taught me more than any tutorial. Here\'s what actually matters.',
    content: `
## Why I Built This

I wanted to go through the complete lifecycle of web development — not just "build a to-do app." I wanted:

- Auth (Supabase)
- File uploads (S3)
- Background processing
- Real-time progress
- Payment tiers
- A production deployment

## Timeline

**August 2025** — Started with the Python AI pipeline. Got Whisper working, basic subtitle generation.

**September 2025** — Built the Node.js backend, added auth, S3 storage, Docker. This was the busiest month.

**October 2025** — Frontend development. Added feedback system, Sentry error logging, contact form, captcha.

**November 2025** — Polish. Upload size management, chunked uploads, tier-based features.

## What Actually Matters

### 1. Docker is non-negotiable
I resisted Docker for weeks. "It works on my machine." Then I spent 3 days debugging a Python dependency issue that Docker would have solved in 5 minutes.

### 2. Error handling is a product feature
Users don't care about your AI pipeline if uploads silently fail. Sentry saved me multiple times. Add it on day one.

### 3. Auth is boring but critical
Supabase Auth was the right choice. Don't build auth yourself. Don't even think about it.

### 4. The frontend takes longer than you think
The React frontend took almost as long as the entire backend + AI pipeline combined. UI polish, responsive design, loading states, error states — it all adds up.

### 5. Background processing changes everything
Without async processing, users would stare at a loading screen for 5 minutes. The progress callback system was one of the best architectural decisions.

## The Stack That Worked

React + Vite + Tailwind for the frontend. Node.js + Express + Prisma for the backend. Python + FastAPI for the AI core. Docker Compose to tie it all together.

Nothing fancy. Just well-chosen, battle-tested tools.

## Would I Do It Again?

Yes. But I'd film the journey next time. The debugging sessions, the architecture decisions, the "oh shit" moments — that's the content people actually want to read.
    `
  },
  {
    slug: 'docker-compose-multi-service',
    title: 'Running 4 Services with Docker Compose: A Practical Guide',
    date: '2025-09-16',
    author: 'Talha Anwar',
    tags: ['Docker', 'DevOps', 'Infrastructure'],
    excerpt: 'How I set up Docker Compose to run React, Node.js, Python, and Redis — including networking, health checks, and environment management.',
    content: `
## The Setup

My app runs 4 services:

\`\`\`yaml
services:
  frontend:
    build: ./frontend
    ports:
      - "5173:5173"
  backend:
    build: ./backend
    ports:
      - "4000:4000"
  python-app:
    build: ./app
    ports:
      - "8000:8000"
  redis:
    image: redis:alpine
    ports:
      - "6379:6379"
\`\`\`

## Key Lessons

### 1. Use external networks for inter-service communication
The backend needs to talk to the Python AI core. Instead of hardcoding IPs, I used Docker's internal DNS:

\`\`\`typescript
// Node.js backend talks to Python via service name
const PYTHON_AI_URL = process.env.PYTHON_AI_URL || 'http://python-app:8000';
\`\`\`

### 2. Health checks are essential
Without health checks, Docker marks a service as "running" even if it's crashing on startup:

\`\`\`yaml
healthcheck:
  test: ["CMD", "curl", "-f", "http://localhost:8000/health"]
  interval: 30s
  timeout: 10s
  retries: 3
\`\`\`

### 3. Environment files per service
Each service has its own \`.env\` file. The backend doesn't need to know about Whisper model paths. The Python app doesn't need Supabase keys.

### 4. Use volumes for development
Mount your source code as a volume during development so changes hot-reload:

\`\`\`yaml
frontend:
  volumes:
    - ./frontend/src:/app/src
\`\`\`

### 5. Redis is your Swiss Army knife
Use it for caching API responses, storing job queues, and rate limiting. It's tiny, fast, and saves you from building custom solutions.

## Common Pitfalls

- **Container name resolution**: Services can reach each other by service name, not container name
- **Port conflicts**: If you're running services both in Docker and locally, watch for port collisions
- **Build cache**: Use \`docker compose build --no-cache\` when your Dockerfile changes aren't being picked up
- **Volume permissions**: Python scripts running as root in Docker can create files owned by root on your host

The full docker-compose.yml is on GitHub.
    `
  },
  {
    slug: 'whisper-vs-cloud-asr',
    title: 'Whisper vs Cloud ASR: Which Should You Use?',
    date: '2025-09-13',
    author: 'Talha Anwar',
    tags: ['AI', 'Whisper', 'Comparison'],
    excerpt: 'I tested local Whisper, AssemblyAI, and Groq for subtitle generation. Here\'s what I found.',
    content: `
## The Options

I needed speech-to-text for my subtitle pipeline. Three options stood out:

1. **Faster-Whisper** (local, open source)
2. **AssemblyAI** (cloud API)
3. **Groq** (cloud API, runs Whisper models on custom hardware)

## Speed

| Backend | 10-min video | Cost |
|---------|-------------|------|
| Faster-Whisper (medium, GPU) | ~45 seconds | Free (self-hosted) |
| AssemblyAI | ~30 seconds | ~$0.37 |
| Groq Whisper | ~8 seconds | ~$0.06 |

Groq is absurdly fast. Their custom LPU hardware crushes Whisper inference.

## Accuracy

All three produce very similar output for clear English speech. Differences appear with:

- **Accents**: Whisper struggles more with heavy accents
- **Background noise**: AssemblyAI handles noise better
- **Multiple speakers**: All need help here (diarization)
- **Music/singing**: Vocal separation helps significantly

## My Recommendation

**Start with Faster-Whisper locally.** It's free, private, and good enough for most use cases. Add AssemblyAI or Groq as alternatives for users who need speed or don't have GPU access.

The key insight: support multiple backends and let users choose. Not everyone has a GPU. Not everyone wants to pay per-minute.

## Integration

I abstracted all three behind a common interface:

\`\`\`python
class TranscriptionResult:
    text: str
    segments: list[Segment]
    language: str
    confidence: float

class ASRBackend(ABC):
    @abstractmethod
    async def transcribe(self, audio_path: str) -> TranscriptionResult: ...

class WhisperBackend(ASRBackend): ...
class AssemblyAIBackend(ASRBackend): ...
class GroqBackend(ASRBackend): ...
\`\`\`

This makes adding new backends trivial — just implement the interface.
    `
  }
];
