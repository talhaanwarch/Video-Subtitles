import journeyRaw from './01-the-journey.md?raw';
import architectureRaw from './02-architecture.md?raw';
import cheapAiRaw from './03-cheap-ai-pipeline.md?raw';

export interface BlogPost {
  slug: string;
  part: number;
  title: string;
  description: string;
  date: string;
  body: string;
  readingMinutes: number;
}

/** Remove a leading YAML frontmatter block (--- ... ---) from raw markdown. */
function stripFrontmatter(raw: string): string {
  const match = raw.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/);
  return match ? raw.slice(match[0].length).replace(/^\s+/, '') : raw;
}

function readingMinutes(text: string): number {
  const words = text.trim().split(/\s+/).length;
  return Math.max(1, Math.round(words / 200));
}

function makePost(
  slug: string,
  part: number,
  title: string,
  description: string,
  date: string,
  raw: string,
): BlogPost {
  const body = stripFrontmatter(raw);
  return { slug, part, title, description, date, body, readingMinutes: readingMinutes(body) };
}

export const posts: BlogPost[] = [
  makePost(
    'the-journey',
    1,
    "I Built a Full SaaS Nobody Used — and I'd Do It Again",
    'An ML engineer’s nine months building an AI subtitle generator. The AI was the easy part. The web app was new. It went live, got no users, and became something better.',
    '2026-06-14',
    journeyRaw,
  ),
  makePost(
    'architecture',
    2,
    'How the Subtitle Generator Actually Works (Three Services, Three Languages)',
    'One video’s journey from upload to download, across a React frontend, a Node backend, and a Python AI core, plus the money decisions that shaped it.',
    '2026-06-14',
    architectureRaw,
  ),
  makePost(
    'cheap-ai-pipeline',
    3,
    'How I Got Good Subtitles Out of Cheap AI Models',
    'The ML engineering behind the subtitle pipeline: why I cut everything into pieces, how I stop cheap LLMs from breaking subtitle timing, and how to get good results from cheap models.',
    '2026-06-14',
    cheapAiRaw,
  ),
];

export function getPost(slug: string | undefined): BlogPost | undefined {
  return posts.find((p) => p.slug === slug);
}
