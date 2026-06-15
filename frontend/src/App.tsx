import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { useAuthStore } from '@/store/auth';
import { useEffect } from 'react';

// Pages
import LandingPage from '@/pages/LandingPage';
import LoginPage from '@/pages/LoginPage';
import RegisterPage from '@/pages/RegisterPage';
import EmailVerificationPage from '@/pages/EmailVerificationPage';
import EmailVerifiedPage from '@/pages/EmailVerifiedPage';
import OAuthCallbackPage from '@/pages/OAuthCallbackPage';
import OAuthWithCaptchaPage from '@/pages/OAuthWithCaptchaPage';
import ModernDashboardPage from '@/pages/ModernDashboardPage';
import ContactPage from '@/pages/ContactPage';
import PrivacyPage from '@/pages/PrivacyPage';
import TermsPage from '@/pages/TermsPage';
import CompliancePage from '@/pages/CompliancePage';
import AboutPage from '@/pages/AboutPage';
import BlogIndexPage from '@/pages/BlogIndexPage';
import BlogPostPage from '@/pages/BlogPostPage';

// Components
import ProtectedRoute from '@/components/ProtectedRoute';
import { Toaster } from '@/components/ui/toaster';
import { ThemeProvider } from '@/components/theme-provider';

function App() {
  const { setLoading, isLoading } = useAuthStore();

  useEffect(() => {
    // Check if user is authenticated on app start
    const token = localStorage.getItem('accessToken');
    if (token) {
      // You could validate the token here with an API call
      setLoading(false);
    } else {
      setLoading(false);
    }
  }, [setLoading]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <ThemeProvider attribute="class" defaultTheme="dark">
      <Router>
        <div className="min-h-screen bg-background">
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/blog" element={<BlogIndexPage />} />
            <Route path="/blog/:slug" element={<BlogPostPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/compliance" element={<CompliancePage />} />
            <Route path="/auth/login" element={<LoginPage />} />
            <Route path="/auth/register" element={<RegisterPage />} />
            <Route path="/auth/verify-email" element={<EmailVerificationPage />} />
            <Route path="/auth/email-verified" element={<EmailVerifiedPage />} />
            <Route path="/auth/callback" element={<OAuthCallbackPage />} />
            <Route path="/auth/oauth-captcha" element={<OAuthWithCaptchaPage />} />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <ModernDashboardPage />
                </ProtectedRoute>
              }
            />
          </Routes>
          <Toaster />
        </div>
      </Router>
    </ThemeProvider>
  );
}

export default App;
