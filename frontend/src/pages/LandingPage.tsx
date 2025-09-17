import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Play, FileText, Languages, Zap, Shield, BarChart3 } from 'lucide-react';

const LandingPage = () => {
  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Play className="h-8 w-8 text-primary" />
              <span className="text-2xl font-bold">VideoSubtitles</span>
            </div>
            <div className="flex items-center space-x-4">
              <Link to="/auth/login">
                <Button variant="ghost">Login</Button>
              </Link>
              <Link to="/auth/register">
                <Button>Get Started</Button>
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-20 px-4">
        <div className="container mx-auto text-center">
          <h1 className="text-4xl md:text-6xl font-bold mb-6">
            AI-Powered Subtitles,
            <span className="text-primary"> Instantly</span>
          </h1>
          <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
            Transform your videos with automatic subtitle generation, multi-language translation,
            and professional-quality output using advanced AI technology.
          </p>
          <Link to="/auth/register">
            <Button size="lg" className="text-lg px-8 py-6">
              Start Creating Subtitles
            </Button>
          </Link>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 px-4 bg-muted/50">
        <div className="container mx-auto">
          <h2 className="text-3xl font-bold text-center mb-12">Powerful Features</h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            <div className="text-center p-6">
              <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <Play className="h-8 w-8 text-primary" />
              </div>
              <h3 className="text-xl font-semibold mb-2">Automatic Subtitle Generation</h3>
              <p className="text-muted-foreground">
                AI-powered speech-to-text using advanced Whisper models for accurate transcription.
              </p>
            </div>

            <div className="text-center p-6">
              <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <Languages className="h-8 w-8 text-primary" />
              </div>
              <h3 className="text-xl font-semibold mb-2">Multi-language Translation</h3>
              <p className="text-muted-foreground">
                Translate subtitles to multiple languages with professional-quality results.
              </p>
            </div>

            <div className="text-center p-6">
              <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <Zap className="h-8 w-8 text-primary" />
              </div>
              <h3 className="text-xl font-semibold mb-2">LLM Enhancement</h3>
              <p className="text-muted-foreground">
                Improve subtitle quality using AI models like OpenAI, Gemini, and more.
              </p>
            </div>

            <div className="text-center p-6">
              <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <FileText className="h-8 w-8 text-primary" />
              </div>
              <h3 className="text-xl font-semibold mb-2">Vocal Separation</h3>
              <p className="text-muted-foreground">
                Separate vocals from background music for better transcription accuracy.
              </p>
            </div>

            <div className="text-center p-6">
              <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <Shield className="h-8 w-8 text-primary" />
              </div>
              <h3 className="text-xl font-semibold mb-2">Secure & Private</h3>
              <p className="text-muted-foreground">
                Your videos are processed securely with enterprise-grade encryption.
              </p>
            </div>

            <div className="text-center p-6">
              <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <BarChart3 className="h-8 w-8 text-primary" />
              </div>
              <h3 className="text-xl font-semibold mb-2">Real-time Analytics</h3>
              <p className="text-muted-foreground">
                Monitor processing status and get detailed analytics on your videos.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section className="py-20 px-4">
        <div className="container mx-auto">
          <h2 className="text-3xl font-bold text-center mb-12">Choose Your Plan</h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8 max-w-6xl mx-auto">
            {/* Free Tier */}
            <div className="border-2 border-primary rounded-lg p-6 text-center bg-primary/5">
              <h3 className="text-2xl font-bold mb-2">Free</h3>
              <div className="text-sm text-muted-foreground mb-4">Perfect for getting started</div>
              <ul className="text-sm space-y-2 mb-6">
                <li>Up to 15 min per video, 20 min per audio</li>
                <li>25 videos, 50 audios per month</li>
                <li>Basic AI transcription</li>
                <li>Standard export formats</li>
              </ul>
              <Link to="/auth/register">
                <Button className="w-full">Get Started Free</Button>
              </Link>
            </div>

            {/* Standard Tier */}
            <div className="border rounded-lg p-6 text-center opacity-60">
              <h3 className="text-2xl font-bold mb-2">Standard</h3>
              <div className="text-sm text-muted-foreground mb-4">For regular creators</div>
              <ul className="text-sm space-y-2 mb-6">
                <li>Up to 30 min per video, 30 min per audio</li>
                <li>50 videos, 100 audios per month</li>
                <li>Advanced AI features</li>
                <li>Priority processing</li>
              </ul>
              <Button variant="outline" className="w-full" disabled>
                Coming Soon
              </Button>
            </div>

            {/* Premium Tier */}
            <div className="border rounded-lg p-6 text-center opacity-60">
              <h3 className="text-2xl font-bold mb-2">Premium</h3>
              <div className="text-sm text-muted-foreground mb-4">For professional use</div>
              <ul className="text-sm space-y-2 mb-6">
                <li>Up to 60 min per video, 60 min per audio</li>
                <li>100 videos, 250 audios per month</li>
                <li>All AI features</li>
                <li>Custom branding</li>
              </ul>
              <Button variant="outline" className="w-full" disabled>
                Coming Soon
              </Button>
            </div>

            {/* Enterprise Tier */}
            <div className="border rounded-lg p-6 text-center opacity-60">
              <h3 className="text-2xl font-bold mb-2">Enterprise</h3>
              <div className="text-sm text-muted-foreground mb-4">For large organizations</div>
              <ul className="text-sm space-y-2 mb-6">
                <li>Up to 150 min per video, 150 min per audio</li>
                <li>500 videos, 500 audios per month</li>
                <li>Custom AI models</li>
                <li>Dedicated support</li>
              </ul>
              <Button variant="outline" className="w-full" disabled>
                Coming Soon
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4">
        <div className="container mx-auto text-center">
          <h2 className="text-3xl font-bold mb-6">Ready to Get Started?</h2>
          <p className="text-xl text-muted-foreground mb-8 max-w-xl mx-auto">
            Join thousands of creators who trust VideoSubtitles for their video processing needs.
          </p>
          <Link to="/auth/register">
            <Button size="lg" className="text-lg px-8 py-6">
              Create Your Account
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t py-8 px-4">
        <div className="container mx-auto text-center text-muted-foreground">
          <p>&copy; 2024 VideoSubtitles. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;