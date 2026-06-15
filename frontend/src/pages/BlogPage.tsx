import { Link } from 'react-router-dom';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { useForceDarkTheme } from '@/hooks/useForceDarkTheme';
import { blogPosts } from '@/data/blog';

const BlogPage = () => {
  useForceDarkTheme();

  return (
    <div className="min-h-screen bg-background">
      <Header showAuth={true} />
      <div className="container mx-auto px-4 py-16 max-w-4xl">
        <div className="mb-12">
          <h1 className="text-4xl font-bold mb-4">Blog</h1>
          <p className="text-muted-foreground text-lg">
            Technical deep-dives, architecture decisions, and lessons learned building AutoVidify.
          </p>
        </div>

        <div className="space-y-8">
          {blogPosts.map((post) => (
            <Link
              key={post.slug}
              to={`/blog/${post.slug}`}
              className="block group"
            >
              <article className="p-6 rounded-lg border border-border bg-card hover:border-cyber-teal/50 transition-all duration-300 hover:shadow-lg hover:shadow-cyber-teal/5">
                <div className="flex items-center gap-3 text-sm text-muted-foreground mb-3">
                  <time>{new Date(post.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</time>
                  <span>·</span>
                  <span>{post.author}</span>
                </div>

                <h2 className="text-2xl font-semibold mb-3 group-hover:text-cyber-teal transition-colors duration-300">
                  {post.title}
                </h2>

                <p className="text-muted-foreground mb-4 leading-relaxed">
                  {post.excerpt}
                </p>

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
              </article>
            </Link>
          ))}
        </div>

        {blogPosts.length === 0 && (
          <div className="text-center py-20">
            <p className="text-muted-foreground text-lg">No posts yet. Check back soon.</p>
          </div>
        )}
      </div>
      <Footer />
    </div>
  );
};

export default BlogPage;
