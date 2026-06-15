# Blog content

Posts on the website are loaded automatically from the Markdown files in this
folder. There is no database and no code to edit.

> **Writing a post as an agent?** See **[HERMES-GUIDE.md](./HERMES-GUIDE.md)** for
> the full authoring guide (voice, structure, accuracy, and quality checklist).

## How to publish a new post

1. Add a Markdown file here named with a number prefix, for example:
   `04-my-new-post.md`. The number controls the order in the list.
2. Put frontmatter at the very top of the file:

   ```markdown
   ---
   title: "My New Post Title"
   description: "One short sentence shown in the blog list."
   date: 2026-07-01
   ---

   Write the post body here in normal Markdown.
   ```

3. That's it. The post appears at `/blog` and `/blog/my-new-post`
   (the slug is the file name without the number prefix and `.md`).

## Notes

- `description` and `date` are optional but recommended.
- Reading time is calculated automatically from the word count.
- Internal links between posts use site paths, e.g. `[the first post](/blog/the-journey)`.
- Add `series: "..."` only for posts that are part of the original launch
  series. Those show a "Part N" label (N comes from the file number prefix).
  Normal standalone posts should leave `series` out.
