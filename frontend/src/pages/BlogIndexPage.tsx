import { Link } from 'react-router-dom';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { useForceDarkTheme } from '@/hooks/useForceDarkTheme';
import { posts } from '@/content/blog/posts';

const BlogIndexPage = () => {
  useForceDarkTheme();

  return (
    <div className="min-h-screen bg-background">
      <Header showAuth={true} />
      <div className="container mx-auto px-4 py-16 max-w-4xl">
        <div className="mb-12">
          <h1 className="text-4xl font-bold mb-4">Blog</h1>
          <p className="text-muted-foreground">
            The story behind AutoVidify: why I built it, how it works, and the AI
            pipeline inside it. A three-part series.
          </p>
        </div>

        <div className="space-y-6">
          {posts.map((post) => (
            <Link
              key={post.slug}
              to={`/blog/${post.slug}`}
              className="block p-6 bg-muted rounded-lg transition-colors hover:bg-muted/70"
            >
              <div className="text-sm text-cyber-teal mb-2">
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
              <h2 className="text-2xl font-semibold mb-2">{post.title}</h2>
              <p className="text-muted-foreground">{post.description}</p>
            </Link>
          ))}
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default BlogIndexPage;
