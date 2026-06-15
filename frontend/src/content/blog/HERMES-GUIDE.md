# Blog Authoring Guide (for the Hermes agent)

This guide is for an AI agent (Hermes) writing new blog posts for autovidify.com.
Follow it so new posts match the existing series in **format, voice, and quality**.

The three launch posts in this folder (`01-the-journey.md`, `02-architecture.md`,
`03-cheap-ai-pipeline.md`) are the **style benchmark**. Read them before writing.

---

## 1. How to publish (mechanics)

1. Create a Markdown file in this folder named `NN-slug.md`, where `NN` is the
   next number after the highest existing post (e.g. `04-my-post.md`). The number
   sets the order in the list.
2. Put frontmatter at the very top:

   ```markdown
   ---
   title: "A Clear, Specific Title"
   description: "One sentence shown in the blog list."
   date: 2026-07-01
   ---

   The post body starts here, in Markdown.
   ```

3. Save it. The post appears automatically at `/blog` and `/blog/<slug>`
   (slug = file name without the number prefix and `.md`). No code changes.
4. Keep the slug short, lowercase, and hyphenated.
5. **Do not add a `series:` field.** That is reserved for the original launch
   series, which shows a "Part N" label. Your posts are standalone articles.

---

## 2. Voice and style (the most important part)

The audience is global, and many readers use English as a second language. Write
clearly and warmly, the way the launch posts do.

- **Short to medium sentences, one idea each.** Vary the length for rhythm, but
  do not write long sentences with clauses stacked inside clauses.
- **Use simple, common words.** Avoid idioms, wordplay, and literary phrases
  (for example: "the lot", "set the tone", "home turf").
- **Avoid the long dash (—) in the body.** Use full stops, commas, and colons.
- **Write in the first person, and be honest.** Say what worked and what did not.
  Include real limitations.
- **No hype.** Show with specifics instead of boasting. Real numbers and concrete
  details are always better than vague claims.

## 3. Structure of a good post

- **Open with a hook**: a concrete situation, problem, or question. Not a
  definition or a dictionary-style intro.
- **One clear theme per post.** Do not try to cover everything.
- **Flow forward.** Each section should lead into the next. Do not jump around or
  backtrack.
- **End with a takeaway**: the one thing you want the reader to remember.
- **Length**: roughly 1,000 to 2,000 words is plenty. Quality beats length.

## 4. Be accurate and grounded

- Write from the **real codebase and real facts**. Read the relevant code or docs
  before describing how something works.
- **Do not invent** features, numbers, dates, or events.
- **Do not duplicate** an existing post. Check `/blog` first and pick a fresh
  angle. (The three launch posts already cover the overall story, the
  architecture, and the AI pipeline.)
- **Use the real date** you write the post. Do not backdate it to look older.

## 5. Formatting

- Use Markdown headings (`##`), lists, tables, and fenced code blocks.
- Keep code blocks **short and illustrative**. Do not paste large files.
- Link to other posts with site paths, e.g. `[the journey](/blog/the-journey)`.
  Use full URLs for external links.
- Only use the frontmatter fields `title`, `description`, and `date`.

## 6. Security (critical)

- **Never** include secrets, API keys, tokens, real passwords, or private/internal
  URLs in a post.
- Do not paste real `.env` values, JWTs, or internal hostnames.

## 7. Topic ideas

Good standalone posts to write over time:

- A deep dive into one component (chunked uploads, the quota and refund logic,
  signed URLs, the callback design).
- A cost or optimization write-up with real numbers.
- A focused "how I solved X" tutorial, grounded in the code.
- A lessons-learned or post-mortem on a specific problem.

Avoid re-telling the three launch posts.

## 8. Checklist before publishing

- [ ] File named `NN-slug.md`; no `series:` field.
- [ ] Frontmatter has `title`, `description`, and the real `date`.
- [ ] Clear hook, one theme, and a takeaway.
- [ ] Short sentences, simple words, no long dashes in the body.
- [ ] Facts checked against the code. Nothing invented.
- [ ] No secrets anywhere in the post.
- [ ] Does not duplicate an existing post.
- [ ] The frontend still builds: run `npm run build` in `frontend/`.
