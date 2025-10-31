import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { useDynamicEmail } from '@/hooks/useDynamicEmail';
import { useForceDarkTheme } from '@/hooks/useForceDarkTheme';

const AboutPage = () => {
  useForceDarkTheme();
  // Dynamically set email addresses to prevent scraping
  useDynamicEmail();

  return (
    <div className="min-h-screen bg-background">
      <Header showAuth={true} />
      <div className="container mx-auto px-4 py-16 max-w-4xl">
        <div className="mb-12">
          <h1 className="text-4xl font-bold mb-4">About AutoVidify</h1>
          <p className="text-muted-foreground">
            Making video content accessible to everyone
          </p>
        </div>

        <div className="prose prose-gray dark:prose-invert max-w-none space-y-8">
          <section>
            <h2 className="text-2xl font-semibold mb-4">Our Mission</h2>
            <p>
              At AutoVidify, we believe that every piece of content deserves to be accessible to everyone, regardless of language barriers or hearing abilities. Our mission is to leverage cutting-edge AI technology to make subtitle generation fast, accurate, and affordable for creators worldwide.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Core Values</h2>
            <div className="grid md:grid-cols-3 gap-6 my-6">
              <div className="p-6 bg-muted rounded-lg">
                <h3 className="text-xl font-medium mb-3">Accuracy First</h3>
                <p>We use advanced AI models to ensure the highest quality transcription</p>
              </div>
              <div className="p-6 bg-muted rounded-lg">
                <h3 className="text-xl font-medium mb-3">User-Centric</h3>
                <p>Built with feedback from thousands of content creators</p>
              </div>
              <div className="p-6 bg-muted rounded-lg">
                <h3 className="text-xl font-medium mb-3">Lightning Fast</h3>
                <p>Process your videos in minutes, not hours</p>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Our Story</h2>
            <p>
              AutoVidify was born from a simple frustration: creating subtitles for videos was too time-consuming and expensive. Our founders, a team of AI researchers and content creators, came together to solve this problem using the latest advances in speech recognition and natural language processing.
            </p>
            <p className="mt-4">
              Today, AutoVidify serves thousands of creators, from independent YouTubers to large media companies, helping them make their content accessible to global audiences. We're constantly improving our technology and adding new features based on user feedback.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Why Choose AutoVidify?</h2>
            <div className="space-y-4">
              <div className="flex items-start space-x-3">
                <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center flex-shrink-0 mt-0.5">
                  <span className="text-primary-foreground text-sm">✓</span>
                </div>
                <div>
                  <h3 className="font-medium">State-of-the-art AI</h3>
                  <p className="text-muted-foreground">We use the latest Whisper models and LLM technology for unmatched accuracy</p>
                </div>
              </div>
              <div className="flex items-start space-x-3">
                <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center flex-shrink-0 mt-0.5">
                  <span className="text-primary-foreground text-sm">✓</span>
                </div>
                <div>
                  <h3 className="font-medium">Multi-language support</h3>
                  <p className="text-muted-foreground">Transcribe and translate in over 50 languages</p>
                </div>
              </div>
              <div className="flex items-start space-x-3">
                <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center flex-shrink-0 mt-0.5">
                  <span className="text-primary-foreground text-sm">✓</span>
                </div>
                <div>
                  <h3 className="font-medium">Vocal separation</h3>
                  <p className="text-muted-foreground">Advanced audio processing for cleaner transcriptions</p>
                </div>
              </div>
              <div className="flex items-start space-x-3">
                <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center flex-shrink-0 mt-0.5">
                  <span className="text-primary-foreground text-sm">✓</span>
                </div>
                <div>
                  <h3 className="font-medium">Enterprise-grade security</h3>
                  <p className="text-muted-foreground">Your content is encrypted and protected</p>
                </div>
              </div>
              <div className="flex items-start space-x-3">
                <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center flex-shrink-0 mt-0.5">
                  <span className="text-primary-foreground text-sm">✓</span>
                </div>
                <div>
                  <h3 className="font-medium">Affordable pricing</h3>
                  <p className="text-muted-foreground">Start free and scale as you grow</p>
                </div>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Contact Us</h2>
            <p>
              Have questions or feedback? We'd love to hear from you.
            </p>
            <div className="mt-4 p-4 bg-muted rounded-lg">
              <p><strong>Email:</strong> <span data-email-display></span></p>
            </div>
          </section>
        </div>
      </div>

      <Footer />
    </div>
  );
};

export default AboutPage;