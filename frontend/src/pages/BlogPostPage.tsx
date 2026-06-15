import { Link, useParams } from 'react-router-dom';
import type { ComponentPropsWithoutRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ArrowLeft } from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { useForceDarkTheme } from '@/hooks/useForceDarkTheme';
import { getPost } from '@/content/blog/posts';

// Render internal links (starting with "/") as SPA links; external links open in a new tab.
const markdownComponents = {
  a: ({ href, children, ...props }: ComponentPropsWithoutRef<'a'>) => {
    if (href && href.startsWith('/')) {
      return (
        <Link to={href} {...props}>
          {children}
        </Link>
      );
    }
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" {...props}>
        {children}
      </a>
    );
  },
};

const BlogPostPage = () => {
  useForceDarkTheme();
  const { slug } = useParams<{ slug: string }>();
  const post = getPost(slug);

  return (
    <div className="min-h-screen bg-background">
      <Header showAuth={true} />
      <div className="container mx-auto px-4 py-16 max-w-3xl">
        <Link
          to="/blog"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-8"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to all posts
        </Link>

        {!post ? (
          <div>
            <h1 className="text-3xl font-bold mb-4">Post not found</h1>
            <p className="text-muted-foreground">
              That post does not exist. <Link to="/blog" className="underline">See all posts.</Link>
            </p>
          </div>
        ) : (
          <article>
            <div className="text-sm text-cyber-teal mb-3">
              {post.part != null && <>Part {post.part} · </>}
              {post.date && (
                <>
                  {new Date(post.date).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })}{' '}
                  ·{' '}
                </>
              )}
              {post.readingMinutes} min read
            </div>
            <div className="prose prose-invert prose-lg max-w-none prose-headings:scroll-mt-24 prose-pre:bg-muted prose-pre:text-foreground prose-a:text-cyber-teal">
              <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                {post.body}
              </ReactMarkdown>
            </div>
          </article>
        )}
      </div>
      <Footer />
    </div>
  );
};

export default BlogPostPage;
