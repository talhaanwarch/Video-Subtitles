import { useParams, Link } from 'react-router-dom';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { useForceDarkTheme } from '@/hooks/useForceDarkTheme';
import { blogPosts } from '@/data/blog';

const renderMarkdown = (md: string): string => {
  let html = md
    // Code blocks
    .replace(/```(\w+)?\n([\s\S]*?)```/g, '<pre class="bg-muted rounded-lg p-4 overflow-x-auto text-sm my-4 border border-border"><code>$2</code></pre>')
    // Inline code
    .replace(/`([^`]+)`/g, '<code class="bg-muted px-1.5 py-0.5 rounded text-sm border border-border">$1</code>')
    // Headers
    .replace(/^### (.+)$/gm, '<h3 class="text-xl font-semibold mt-8 mb-3">$1</h3>')
    .replace(/^## (.+)$/gm, '<h2 class="text-2xl font-bold mt-10 mb-4 pb-2 border-b border-border">$1</h2>')
    // Bold
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    // Lists
    .replace(/^- (.+)$/gm, '<li class="ml-4 mb-1">$1</li>')
    .replace(/^(\d+)\. (.+)$/gm, '<li class="ml-4 mb-1 list-decimal">$2</li>')
    // Tables (basic)
    .replace(/\|(.+)\|/g, (match) => {
      const cells = match.split('|').filter(Boolean).map(c => c.trim());
      if (cells.every(c => /^[-:]+$/.test(c))) return '';
      const tag = 'td';
      return '<tr>' + cells.map(c => `<${tag} class="px-3 py-2 border border-border">${c}</${tag}>`).join('') + '</tr>';
    })
    // Paragraphs
    .replace(/\n\n/g, '</p><p class="mb-4 leading-relaxed">')
    // Line breaks
    .replace(/\n/g, '<br />');

  // Wrap tables
  html = html.replace(/(<tr>[\s\S]*?<\/tr>[\s\S]*?(?=<\/?(?:h[1-6]|p|pre|ul|ol|li|hr|$)))/g, '<div class="overflow-x-auto my-4"><table class="w-full border-collapse border border-border text-sm">$1</table></div>');

  // Wrap consecutive li elements in ul
  html = html.replace(/(<li[^>]*>.*?<\/li>(\s*<br\s*\/?>\s*<li[^>]*>.*?<\/li>)*)/g, '<ul class="list-disc mb-4">$1</ul>');

  return '<p class="mb-4 leading-relaxed">' + html + '</p>';
};

const BlogPostPage = () => {
  useForceDarkTheme();
  const { slug } = useParams<{ slug: string }>();
  const post = blogPosts.find((p) => p.slug === slug);

  if (!post) {
    return (
      <div className="min-h-screen bg-background">
        <Header showAuth={true} />
        <div className="container mx-auto px-4 py-20 text-center">
          <h1 className="text-3xl font-bold mb-4">Post not found</h1>
          <Link to="/blog" className="text-cyber-teal hover:underline">
            ← Back to blog
          </Link>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header showAuth={true} />
      <article className="container mx-auto px-4 py-16 max-w-3xl">
        <Link to="/blog" className="text-cyber-teal hover:underline text-sm mb-8 inline-block">
          ← Back to blog
        </Link>

        <header className="mb-10">
          <div className="flex items-center gap-3 text-sm text-muted-foreground mb-4">
            <time>{new Date(post.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</time>
            <span>·</span>
            <span>{post.author}</span>
          </div>
          <h1 className="text-4xl font-bold mb-4">{post.title}</h1>
          <div className="flex flex-wrap gap-2">
            {post.tags.map((tag) => (
              <span
                key={tag}
                className="px-3 py-1 text-xs rounded-full bg-muted text-muted-foreground border border-border"
              >
                {tag}
              </span>
            ))}
          </div>
        </header>

        <div
          className="prose prose-gray dark:prose-invert max-w-none text-foreground"
          dangerouslySetInnerHTML={{ __html: renderMarkdown(post.content) }}
        />
      </article>
      <Footer />
    </div>
  );
};

export default BlogPostPage;
