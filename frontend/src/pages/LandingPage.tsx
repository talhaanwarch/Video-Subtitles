import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import ParticleBackground from '@/components/ParticleBackground';
import { useScrollAnimation } from '@/hooks/useScrollAnimation';
import {
  Play,
  Mic,
  AudioLines,
  Link2,
  Languages,
  Zap,
  Shield,
  ArrowRight,
  CheckCircle,
  Upload,
  Wand2,
  Download,
  X
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForceDarkTheme } from '@/hooks/useForceDarkTheme';

const LandingPage = () => {
  useForceDarkTheme();
  const [isLoaded, setIsLoaded] = useState(false);
  const [isDemoOpen, setIsDemoOpen] = useState(false);

  useEffect(() => {
    setIsLoaded(true);
  }, []);

  return (
    <div className="min-h-screen bg-gradient-cosmic text-off-white relative overflow-hidden">
      <ParticleBackground />
      
      <div className="relative z-10">
        <Header />

        {/* Hero Section */}
        <section className="py-32 px-4 relative">
          <div className="container mx-auto text-center">
            <div className={`max-w-5xl mx-auto ${isLoaded ? 'animate-fade-in' : 'opacity-0'}`}>
              <h1 className="text-5xl md:text-7xl font-bold mb-8 leading-tight">
                <span className="text-glow-amethyst bg-gradient-to-r from-electric-amethyst to-cyber-teal bg-clip-text text-transparent">
                  Precision-Perfect Subtitles
                </span>
                <br />
                <span className="text-off-white">Where Accuracy Matters Most.</span>
              </h1>
              <p className="text-xl md:text-2xl text-off-white/80 mb-12 max-w-3xl mx-auto leading-relaxed">
                Advanced AI that captures every word. Upload a file or paste a link, and get
                clean, accurate subtitles you can publish without re-checking. Paid plans push
                accuracy up to 99.9% — built for work where every word counts.
              </p>
              <div className="flex flex-col sm:flex-row gap-6 justify-center items-center">
                <Link to="/auth/register">
                  <Button
                    size="lg"
                    className="text-lg px-8 py-4 bg-electric-amethyst hover:bg-electric-amethyst/90 text-white border-0 hover-lift hover-glow animate-pulse-glow rounded-full hover-shimmer"
                  >
                    Start Creating Free
                    <ArrowRight className="ml-2 h-5 w-5 hover-rotate" />
                  </Button>
                </Link>
                <Button
                  variant="outline"
                  size="lg"
                  onClick={() => setIsDemoOpen(true)}
                  className="text-lg px-8 py-4 border-cyber-teal text-cyber-teal hover:bg-cyber-teal hover:text-cosmic-navy rounded-full hover-lift hover-glow"
                >
                  Watch Demo
                  <Play className="ml-2 h-5 w-5 hover-rotate" />
                </Button>
              </div>
            </div>
          </div>
        </section>

        {/* Demo Video Modal */}
        {isDemoOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in"
            onClick={() => setIsDemoOpen(false)}
          >
            <div
              className="relative w-full max-w-4xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => setIsDemoOpen(false)}
                aria-label="Close demo video"
                className="absolute -top-12 right-0 text-off-white/80 hover:text-off-white transition-colors"
              >
                <X className="h-8 w-8" />
              </button>
              <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-cyber-teal/40 shadow-2xl">
                <iframe
                  className="absolute inset-0 h-full w-full"
                  src="https://www.youtube.com/embed/wTpObYIqZfE?autoplay=1"
                  title="Product Demo"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            </div>
          </div>
        )}

        {/* Features Section */}
        <section id="features" className="py-24 px-4 relative">
          <div className="container mx-auto">
            <FeaturesSection />
          </div>
        </section>

        {/* How It Works Section */}
        <section id="how-it-works" className="py-24 px-4 relative">
          <div className="container mx-auto">
            <HowItWorksSection />
          </div>
        </section>

        {/* Pricing Section */}
        <section id="pricing" className="py-24 px-4 relative">
          <div className="container mx-auto">
            <PricingSection />
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-24 px-4 relative">
          <div className="container mx-auto text-center">
            <CTASection />
          </div>
        </section>

        <Footer />
      </div>
    </div>
  );
};

// Features Section Component
const FeaturesSection = () => {
  const { ref, isVisible } = useScrollAnimation({ threshold: 0.1 });
  
  return (
    <div ref={ref} className={`text-center ${isVisible ? 'animate-slide-up' : 'opacity-0'}`}>
      <div className="mb-16">
        <h2 className="text-4xl md:text-5xl font-bold mb-6 text-glow-amethyst">
          Accuracy-First Technology
        </h2>
        <p className="text-xl text-off-white/70 max-w-2xl mx-auto">
          Advanced features designed for maximum precision and quality
        </p>
      </div>
      
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 max-w-6xl mx-auto">
        <FeatureCard
          icon={<Mic className="h-8 w-8 text-white" />}
          title="Ultra-Accurate Transcription"
          description="Advanced speech-to-text that captures every word. Up to 90% accuracy on Free, and up to 99.9% on paid plans."
          delay={0}
          isVisible={isVisible}
        />
        <FeatureCard
          icon={<Languages className="h-8 w-8 text-white" />}
          title="Precision Translation"
          description="Context-aware translation that preserves meaning and nuance across 50+ languages with human-level accuracy."
          delay={0.1}
          isVisible={isVisible}
        />
        <FeatureCard
          icon={<Zap className="h-8 w-8 text-white" />}
          title="AI-Powered Refinement"
          description="Advanced language models enhance subtitles with perfect punctuation, grammar, and contextual understanding."
          delay={0.2}
          isVisible={isVisible}
        />
        <FeatureCard
          icon={<AudioLines className="h-8 w-8 text-white" />}
          title="Advanced Audio Processing"
          description="Vocal separation isolates speech from background music and noise for crystal-clear transcription. Available on paid plans."
          delay={0.3}
          isVisible={isVisible}
        />
        <FeatureCard
          icon={<Shield className="h-8 w-8 text-white" />}
          title="Quality Assurance"
          description="Multi-stage validation process ensures every subtitle meets our rigorous accuracy standards before delivery."
          delay={0.4}
          isVisible={isVisible}
        />
        <FeatureCard
          icon={<Link2 className="h-8 w-8 text-white" />}
          title="Import from a Link"
          description="No download needed. Paste a link from X, TikTok, Instagram, Facebook, Reddit, Vimeo, and more — we fetch and process it for you."
          delay={0.5}
          isVisible={isVisible}
        />
      </div>
    </div>
  );
};

const FeatureCard = ({ icon, title, description, delay, isVisible }: {
  icon: React.ReactNode;
  title: string;
  description: string;
  delay: number;
  isVisible: boolean;
}) => {
  return (
    <div
      className={`bg-glassmorphism rounded-2xl p-8 hover-lift hover-glow ${
        isVisible ? 'animate-slide-up opacity-100' : 'opacity-0'
      }`}
      style={{ transitionDelay: `${delay}s` }}
    >
      <div className="w-16 h-16 bg-gradient-to-br from-electric-amethyst to-cyber-teal rounded-2xl flex items-center justify-center mb-4 animate-float hover-glow mx-auto">
        {icon}
      </div>
      <h3 className="text-2xl font-bold mb-4 text-electric-amethyst hover-underline text-center">{title}</h3>
      <p className="text-off-white/70 leading-relaxed">{description}</p>
    </div>
  );
};

// How It Works Section Component
const HowItWorksSection = () => {
  const { ref, isVisible } = useScrollAnimation({ threshold: 0.1 });
  
  return (
    <div ref={ref} className={isVisible ? 'animate-slide-up' : 'opacity-0'}>
      <div className="text-center mb-16">
        <h2 className="text-4xl md:text-5xl font-bold mb-6 text-glow-amethyst">
          Our Precision Process
        </h2>
        <p className="text-xl text-off-white/70 max-w-2xl mx-auto">
          Meticulous attention to detail at every step for perfect results
        </p>
      </div>
      
      <div className="max-w-4xl mx-auto">
        <div className="relative">
          {/* Timeline line */}
          <div className="absolute left-1/2 transform -translate-x-1/2 w-1 h-full bg-gradient-to-b from-cyber-teal to-electric-amethyst opacity-30"></div>
          
          {/* Steps */}
          <div className="space-y-16">
            <TimelineStep
              number="01"
              title="Add Your Content"
              description="Upload a video or audio file, or paste a link — we support all major formats and platforms"
              icon={<Upload className="h-12 w-12 text-cyber-teal mx-auto" />}
              isVisible={isVisible}
              delay={0}
              isLeft={true}
            />
            <TimelineStep
              number="02"
              title="Precision Analysis"
              description="Our advanced AI meticulously analyzes and transcribes with maximum accuracy"
              icon={<Wand2 className="h-12 w-12 text-cyber-teal mx-auto" />}
              isVisible={isVisible}
              delay={0.2}
              isLeft={false}
            />
            <TimelineStep
              number="03"
              title="Perfect Output"
              description="Download your perfectly timed, accurate subtitles in multiple professional formats"
              icon={<Download className="h-12 w-12 text-cyber-teal mx-auto" />}
              isVisible={isVisible}
              delay={0.4}
              isLeft={true}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

const TimelineStep = ({ number, title, description, icon, isVisible, delay, isLeft }: {
  number: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  isVisible: boolean;
  delay: number;
  isLeft: boolean;
}) => {
  return (
    <div
      className={`flex items-center justify-between ${
        isVisible ? 'animate-slide-up opacity-100' : 'opacity-0'
      }`}
      style={{ transitionDelay: `${delay}s` }}
    >
      {isLeft ? (
        <>
          <div className="w-5/12 text-right pr-8">
            <h3 className="text-2xl font-bold mb-2 text-electric-amethyst">{title}</h3>
            <p className="text-off-white/70">{description}</p>
          </div>
          <div className="w-2/12 flex justify-center">
            <div className="w-16 h-16 bg-gradient-to-br from-cyber-teal to-electric-amethyst rounded-full flex items-center justify-center text-2xl font-bold text-white animate-pulse-glow">
              {number}
            </div>
          </div>
          <div className="w-5/12 pl-8">{icon}</div>
        </>
      ) : (
        <>
          <div className="w-5/12 text-right pr-8">{icon}</div>
          <div className="w-2/12 flex justify-center">
            <div className="w-16 h-16 bg-gradient-to-br from-cyber-teal to-electric-amethyst rounded-full flex items-center justify-center text-2xl font-bold text-white animate-pulse-glow">
              {number}
            </div>
          </div>
          <div className="w-5/12 pl-8">
            <h3 className="text-2xl font-bold mb-2 text-electric-amethyst">{title}</h3>
            <p className="text-off-white/70">{description}</p>
          </div>
        </>
      )}
    </div>
  );
};

// Pricing Section Component
const PricingSection = () => {
  const { ref, isVisible } = useScrollAnimation({ threshold: 0.1 });
  
  return (
    <div ref={ref} className={isVisible ? 'animate-slide-up' : 'opacity-0'}>
      <div className="text-center mb-16">
        <h2 className="text-4xl md:text-5xl font-bold mb-6 text-glow-amethyst">
          Choose Your Plan
        </h2>
        <p className="text-xl text-off-white/70 max-w-2xl mx-auto">
          Start free. Upgrade for higher accuracy, longer videos, and no watermark.
        </p>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8 max-w-6xl mx-auto">
        <PricingCard
          plan="Free"
          description="Perfect for getting started"
          features={[
            "Up to 15 min per video/audio",
            "25 videos, 25 audios per month",
            "Up to 90% accuracy",
            "Professional export formats",
            "Basic quality assurance",
            "Some manual tweaks may be required",
            "Includes watermark"
          ]}
          badge="START FREE"
          highlight={false}
          available={true}
          isVisible={isVisible}
          delay={0}
        />
        <PricingCard
          plan="Standard"
          description="For regular creators"
          features={[
            "Up to 30 min per video/audio",
            "50 videos, 100 audios per month",
            "Up to 99.9% accuracy",
            "Professional export formats",
            "No watermark",
            "Vocal separation from music"
          ]}
          badge={null}
          highlight={false}
          available={false}
          isVisible={isVisible}
          delay={0.1}
        />
        <PricingCard
          plan="Premium"
          description="For professional use"
          features={[
            "Up to 60 min per video/audio",
            "100 videos, 250 audios per month",
            "Up to 99.9% accuracy",
            "Professional export formats",
            "No watermark",
            "Vocal separation from music",
            "Priority custom support and feedback response"
          ]}
          badge="BEST PERFORMANCE"
          highlight={true}
          available={false}
          isVisible={isVisible}
          delay={0.2}
        />
        <PricingCard
          plan="Enterprise"
          description="For large organizations"
          features={[
            "Up to 150 min per video/audio",
            "500 videos, 500 audios per month",
            "Up to 99.9% accuracy",
            "Professional export formats",
            "No watermark",
            "Vocal separation from music",
            "Custom AI model trained on your specific data"
          ]}
          badge={null}
          highlight={false}
          available={false}
          isVisible={isVisible}
          delay={0.3}
        />
      </div>
    </div>
  );
};

const PricingCard = ({ plan, description, features, badge, highlight, available, isVisible, delay }: {
  plan: string;
  description: string;
  features: string[];
  badge: string | null;
  highlight: boolean;
  available: boolean;
  isVisible: boolean;
  delay: number;
}) => {
  return (
    <div
      className={`bg-glassmorphism rounded-2xl p-8 text-center hover-lift relative ${
        isVisible ? 'animate-slide-up opacity-100' : 'opacity-0'
      } ${highlight ? 'border-2 border-electric-amethyst animate-pulse-glow' : 'border border-cyber-teal/10'}`}
      style={{ transitionDelay: `${delay}s` }}
    >
      {badge && (
        <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
          <span className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap text-white ${
            highlight ? 'bg-electric-amethyst' : 'bg-cyber-teal'
          }`}>
            {badge}
          </span>
        </div>
      )}
      <h3 className={`text-2xl font-bold mb-2 ${highlight ? 'text-electric-amethyst' : 'text-off-white'}`}>
        {plan}
      </h3>
      <div className="text-sm text-off-white/70 mb-6">{description}</div>
      <ul className="text-sm space-y-3 mb-8 text-left">
        {features.map((feature, index) => (
          <li key={index} className="flex items-center">
            <CheckCircle className="h-5 w-5 text-cyber-teal mr-2 flex-shrink-0" />
            {feature}
          </li>
        ))}
      </ul>
      {available ? (
        <Link to="/auth/register">
          <Button className="w-full bg-electric-amethyst hover:bg-electric-amethyst/90 text-white border-0 rounded-full">
            Get Started Free
          </Button>
        </Link>
      ) : (
        <Button variant="outline" className="w-full border-cyber-teal text-cyber-teal rounded-full" disabled>
          Coming Soon
        </Button>
      )}
    </div>
  );
};

// CTA Section Component
const CTASection = () => {
  const { ref, isVisible } = useScrollAnimation({ threshold: 0.1 });
  
  return (
    <div
      ref={ref}
      className={`bg-glassmorphism rounded-3xl p-16 max-w-4xl mx-auto ${
        isVisible ? 'animate-slide-up' : 'opacity-0'
      }`}
    >
      <h2 className="text-4xl md:text-5xl font-bold mb-6 text-glow-amethyst">
        Experience Unmatched Accuracy?
      </h2>
      <p className="text-xl text-off-white/70 mb-8 max-w-2xl mx-auto">
        Join thousands of professionals who choose autovidify for uncompromising subtitle quality.
      </p>
      <Link to="/auth/register">
        <Button
          size="lg"
          className="text-lg px-8 py-4 bg-electric-amethyst hover:bg-electric-amethyst/90 text-white border-0 hover-lift animate-pulse-glow rounded-full"
        >
          Create Your Account
          <ArrowRight className="ml-2 h-5 w-5" />
        </Button>
      </Link>
    </div>
  );
};

export default LandingPage;