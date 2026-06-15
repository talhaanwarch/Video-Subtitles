// Blog posts are auto-discovered from the Markdown files in this folder.
//
// To publish a new post (e.g. written by an agent), just drop a Markdown file
// here named like `04-my-post-title.md` with frontmatter at the top:
//
//   ---
//   title: "My Post Title"
//   description: "One-line summary shown in the listing."
//   date: 2026-07-01
//   ---
//
// The number prefix controls ordering. Add `series: "..."` only for posts that
// belong to the original launch series (those show a "Part N" label).
// No other code changes are needed.

interface Frontmatter {
  title?: string;
  description?: string;
  date?: string;
  series?: string;
}

export interface BlogPost {
  slug: string;
  order: number;
  part?: number;
  series?: string;
  title: string;
  description: string;
  date: string;
  body: string;
  readingMinutes: number;
}

// Only number-prefixed Markdown files are treated as posts. This excludes
// README.md, HERMES-GUIDE.md, and any other docs that live in this folder.
const rawFiles = import.meta.glob('./[0-9]*-*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

function parseFrontmatter(raw: string): { data: Frontmatter; body: string } {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) return { data: {}, body: raw };

  const data: Record<string, string> = {};
  for (const line of match[1].split(/\r?\n/)) {
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    let value = line.slice(idx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    data[key] = value;
  }

  return { data, body: raw.slice(match[0].length).replace(/^\s+/, '') };
}

function readingMinutes(text: string): number {
  const words = text.trim().split(/\s+/).length;
  return Math.max(1, Math.round(words / 200));
}

export const posts: BlogPost[] = Object.entries(rawFiles)
  // Only number-prefixed files are posts (ignores README.md and similar).
  .filter(([path]) => /^\d+-.+\.md$/.test(path.split('/').pop() ?? ''))
  .map(([path, raw]) => {
    const { data, body } = parseFrontmatter(raw);
    const fileName = path.split('/').pop() ?? path;
    const matched = fileName.match(/^(\d+)-(.+)\.md$/)!;
    const order = parseInt(matched[1], 10);
    const slug = matched[2];
    const isSeries = Boolean(data.series);

    return {
      slug,
      order,
      part: isSeries ? order : undefined,
      series: data.series,
      title: data.title ?? slug,
      description: data.description ?? '',
      date: data.date ?? '',
      body,
      readingMinutes: readingMinutes(body),
    };
  })
  .sort((a, b) => a.order - b.order);

export function getPost(slug: string | undefined): BlogPost | undefined {
  return posts.find((p) => p.slug === slug);
}
