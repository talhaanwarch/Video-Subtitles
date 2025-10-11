import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import TurnstileCaptcha from '@/components/TurnstileCaptcha';
import { Mail, Clock } from 'lucide-react';
import api from '@/lib/api';
import { useDynamicEmail } from '@/hooks/useDynamicEmail';

const ContactPage = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: '',
    message: ''
  });
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Dynamically set email addresses to prevent scraping
  useDynamicEmail('[data-email-link]', 'support@autovidify.com', true);
  useDynamicEmail('[data-email-display]');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate CAPTCHA
    if (!captchaToken) {
      setError('Please complete the security check');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      // Send contact form with CAPTCHA verification
      await api.post('/api/contact', { ...formData, captchaToken });
      setSubmitted(true);
    } catch (error: unknown) {
      console.error('Failed to submit contact form:', error);
      const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setError(message || 'Failed to send message. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData(prev => ({
      ...prev,
      [e.target.name]: e.target.value
    }));
  };

  if (submitted) {
    return (
      <div className="min-h-screen bg-background">
        <Header showAuth={true} />

        <div className="container mx-auto px-4 py-20">
          <div className="max-w-2xl mx-auto text-center">
            {/* Success Message */}
            <div className="bg-card border rounded-lg p-12">
              <div className="mb-8">
                <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                  <svg className="h-10 w-10 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <h1 className="text-4xl font-bold mb-4 text-green-600">Message Sent!</h1>
                <p className="text-lg text-muted-foreground mb-8">
                  Thank you for reaching out. We'll get back to you within 24 hours.
                </p>
              </div>

              <div className="space-y-4">
                <Button
                  onClick={() => setSubmitted(false)}
                  variant="outline"
                  size="lg"
                  className="px-8"
                >
                  Send Another Message
                </Button>

                <div className="text-sm text-muted-foreground">
                  <p>Need immediate assistance?</p>
                  <a data-email-link className="text-primary hover:underline">
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>

        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header showAuth={true} />

      <div className="container mx-auto px-4 py-12">
        <div className="grid lg:grid-cols-2 gap-12 max-w-6xl mx-auto">
          {/* Contact Form */}
          <div className="bg-card border rounded-lg p-8">
            <h2 className="text-2xl font-semibold mb-6">Send us a Message</h2>

            {error && (
              <div className="bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-md mb-6">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label htmlFor="name" className="block text-sm font-medium mb-2">
                  Full Name *
                </label>
                <Input
                  id="name"
                  name="name"
                  type="text"
                  required
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="Your full name"
                />
              </div>

              <div>
                <label htmlFor="email" className="block text-sm font-medium mb-2">
                  Email Address *
                </label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  required
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="your@email.com"
                />
              </div>

              <div>
                <label htmlFor="subject" className="block text-sm font-medium mb-2">
                  Subject *
                </label>
                <Input
                  id="subject"
                  name="subject"
                  type="text"
                  required
                  value={formData.subject}
                  onChange={handleChange}
                  placeholder="What's this about?"
                />
              </div>

              <div>
                <label htmlFor="message" className="block text-sm font-medium mb-2">
                  Message *
                </label>
                <Textarea
                  id="message"
                  name="message"
                  required
                  value={formData.message}
                  onChange={handleChange}
                  rows={6}
                  placeholder="Tell us more about your question or feedback..."
                />
              </div>

              {/* CAPTCHA */}
              <div className="mb-4">
                <TurnstileCaptcha
                  onTokenChange={setCaptchaToken}
                  resetTrigger={submitted ? 1 : 0}
                />
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={isSubmitting || !captchaToken}
              >
                {isSubmitting ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current mr-2"></div>
                    Sending...
                  </>
                ) : (
                  <>
                    <Mail className="h-4 w-4 mr-2" />
                    Send Message
                  </>
                )}
              </Button>
            </form>
          </div>

          {/* Contact Information */}
          <div className="space-y-8">
            <div>
              <h2 className="text-2xl font-semibold mb-6">Contact Information</h2>
              <div className="space-y-6">
                <div className="flex items-start space-x-4">
                  <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Mail className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-medium mb-1">Email</h3>
                    <p data-email-display className="text-muted-foreground"></p>
                    <p className="text-sm text-muted-foreground mt-1">
                      We typically respond within 24 hours
                    </p>
                  </div>
                </div>

                <div className="flex items-start space-x-4">
                  <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Clock className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-medium mb-1">Response Time</h3>
                    <p className="text-muted-foreground">Usually within 24 hours</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      For urgent issues, please call us directly
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* FAQ Preview */}
            <div className="bg-muted/50 rounded-lg p-6">
              <h3 className="font-semibold mb-3">Common Questions</h3>
              <div className="space-y-3 text-sm">
                <div>
                  <p className="font-medium text-primary">How long does video processing take?</p>
                  <p className="text-muted-foreground">Most videos are processed within 5-15 minutes depending on length and complexity.</p>
                </div>
                <div>
                  <p className="font-medium text-primary">What file formats are supported?</p>
                  <p className="text-muted-foreground">We support MP4, AVI, MOV, MKV, WebM for video and MP3, WAV, M4A, FLAC, AAC for audio.</p>
                </div>
                <div>
                  <p className="font-medium text-primary">Is my data secure?</p>
                  <p className="text-muted-foreground">Yes, all files are encrypted and processed securely. We don't store your content permanently.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
};

export default ContactPage;
