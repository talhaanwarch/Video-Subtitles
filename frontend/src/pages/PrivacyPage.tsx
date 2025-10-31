import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { useDynamicEmail } from '@/hooks/useDynamicEmail';
import { useForceDarkTheme } from '@/hooks/useForceDarkTheme';

const PrivacyPage = () => {
  useForceDarkTheme();
  // Dynamically set email addresses to prevent scraping
  useDynamicEmail();

  return (
    <div className="min-h-screen bg-background">
      <Header showAuth={true} />
      <div className="container mx-auto px-4 py-16 max-w-4xl">
        <div className="mb-12">
          <h1 className="text-4xl font-bold mb-4">Privacy Policy</h1>
          <p className="text-muted-foreground">
            Last updated: {new Date().toLocaleDateString()}
          </p>
        </div>

        <div className="prose prose-gray dark:prose-invert max-w-none space-y-8">
          <section>
            <h2 className="text-2xl font-semibold mb-4">Introduction</h2>
            <p>
              At autovidify ("we," "our," or "us"), we are committed to protecting your privacy and ensuring the security of your personal information. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our video subtitle generation and processing services.
            </p>
            <p className="mt-4">
              Please read this Privacy Policy carefully to understand our practices regarding your data and how we handle it. By using autovidify, you acknowledge that you have read and understood this Privacy Policy.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Information We Collect</h2>

            <h3 className="text-xl font-medium mb-3">Personal Information</h3>
            <p className="mb-4">
              We collect personal information that you voluntarily provide to us when you:
            </p>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li>Create an account on our platform</li>
              <li>Log in to your account</li>
              <li>Upload videos or audio files for processing</li>
              <li>Contact our support team</li>
              <li>Subscribe to our newsletter or marketing communications</li>
            </ul>
            <p>This may include:</p>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li>Name and email address</li>
              <li>Account credentials (username, password)</li>
              <li>Profile information</li>
              <li>Payment information (if applicable)</li>
              <li>Communication preferences</li>
            </ul>

            <h3 className="text-xl font-medium mb-3">Content and Files</h3>
            <p className="mb-4">
              When you use our service, we collect and process the content you upload, including:
            </p>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li>Video files (MP4, AVI, MOV, MKV, WebM)</li>
              <li>Audio files (MP3, WAV, M4A, FLAC, AAC)</li>
              <li>Generated subtitles and translations</li>
              <li>Processing configurations and preferences</li>
            </ul>

            <h3 className="text-xl font-medium mb-3">Usage Information</h3>
            <p className="mb-4">
              We automatically collect certain information about your use of our services:
            </p>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li>Device information (IP address, browser type, operating system)</li>
              <li>Usage patterns and preferences</li>
              <li>Log data and performance metrics</li>
              <li>Cookies and similar tracking technologies</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Data Storage and Third-Party Services</h2>
            <p className="mb-4">
              autovidify utilizes third-party service providers for data storage and management. Specifically:
            </p>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li><strong>Supabase:</strong> Used for database management, user authentication, and certain metadata storage</li>
              <li><strong>Amazon S3:</strong> Used for file storage, including uploaded videos, audio files, and generated artifacts</li>
            </ul>
            <p className="mb-4 font-semibold">
              Important Security Notice:
            </p>
            <p className="mb-4">
              While we implement reasonable security measures, we cannot guarantee uninterrupted or error-free service. autovidify shall not be held liable for any data loss, corruption, unauthorized access, or leakage resulting from technical failures, security breaches, acts of third parties, or any other cause beyond our direct control.
            </p>
            <p>
              Your data may be stored and processed in jurisdictions different from your own. We rely on the security measures and data protection practices of our third-party service providers.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">How We Use Your Information</h2>
            <p className="mb-4">We use the collected information for various purposes, including:</p>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li>Providing and maintaining our video processing services</li>
              <li>Managing your account and processing transactions</li>
              <li>Communicating with you about updates and support</li>
              <li>Ensuring security and preventing fraud</li>
              <li>Complying with legal obligations</li>
              <li>Analytics and performance monitoring</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Machine Learning and Data Usage</h2>
            <p className="mb-4 font-semibold">
              Our Commitment to Your Content:
            </p>
            <p className="mb-4">
              We state unequivocally that user data and uploaded content will NOT be used for:
            </p>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li>Training any machine learning models</li>
              <li>Fine-tuning or improving internal AI systems</li>
              <li>Developing new algorithms or technologies</li>
              <li>Any purpose other than providing the specific services you request</li>
            </ul>
            <p>
              Your content is processed solely for the purpose of generating subtitles, translations, and other services you explicitly request. We do not use your content to improve our underlying technologies.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Data Security</h2>
            <p className="mb-4">
              We implement appropriate technical and organizational security measures to protect your personal information. However, it is important to understand:
            </p>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li>We rely on third-party service providers, for data storage, LLM APIs, and more</li>
              <li>No method of transmission over the internet is 100% secure</li>
              <li>We cannot guarantee absolute security of your data</li>
              <li>Security breaches of third-party providers are beyond our direct control</li>
            </ul>
            <p>
              While we strive to maintain security standards, you acknowledge that any data storage involves inherent risks, and you use the service at your own risk.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Data Retention</h2>
            <p className="mb-4">
              We retain your personal information only as long as necessary to fulfill the purposes outlined in this Privacy Policy. However:
            </p>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li>Uploaded files and processing results may be stored on third-party servers</li>
              <li>Retention periods may be influenced by third-party provider policies</li>
              <li>We cannot guarantee immediate deletion of data from third-party systems</li>
              <li>Some data may be retained for backup and recovery purposes</li>
            </ul>
            <p>
              We recommend that you do not upload sensitive or confidential information that you cannot risk being stored on third-party infrastructure.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Your Rights and Choices</h2>
            <p className="mb-4">You have certain rights regarding your personal information:</p>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li><strong>Access:</strong> Request information about the personal data we hold about you</li>
              <li><strong>Correction:</strong> Request correction of inaccurate or incomplete information</li>
              <li><strong>Deletion:</strong> Request deletion of your personal information (subject to third-party limitations)</li>
              <li><strong>Portability:</strong> Request a copy of your data in a machine-readable format</li>
              <li><strong>Restriction:</strong> Request limitation of processing under certain circumstances</li>
              <li><strong>Objection:</strong> Object to processing for direct marketing purposes</li>
            </ul>
            <p className="mb-4">
              Please note that our ability to fulfill these requests may be limited by our reliance on third-party service providers and their data handling practices.
            </p>
            <p>
              To exercise these rights, please contact us using the information provided in the Contact section below.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Cookies and Tracking Technologies</h2>
            <p>
              We use cookies and similar tracking technologies to collect and use personal information about you. You can control cookies through your browser settings, but some features of our services may not function properly without them.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Third-Party Services and APIs</h2>
            <p className="mb-4">
              Our service integrates with various third-party APIs for core functionalities, including subtitle generation and processing. These third-party providers have their own data handling practices:
            </p>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li>We are not responsible for the privacy practices of these third parties</li>
              <li>Data shared with these providers is subject to their privacy policies</li>
              <li>We encourage you to review the privacy policies of any third-party services</li>
              <li>We cannot guarantee the security or privacy practices of external API providers</li>
            </ul>
            <p>
              Your use of our service constitutes acceptance of these third-party integrations and their associated data handling practices.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">International Data Transfers</h2>
            <p>
              Your information may be transferred to and processed in countries other than your own, including through our third-party service providers. While we endeavor to ensure such transfers comply with applicable data protection laws, we cannot guarantee compliance with all international data protection regulations.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Children's Privacy</h2>
            <p>
              Our service is not intended for children under the age of 13. We do not knowingly collect personal information from children under 13. If you become aware that a child has provided us with personal information, please contact us immediately.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Changes to This Privacy Policy</h2>
            <p>
              We may update this Privacy Policy from time to time. We will notify you of any changes by posting the new Privacy Policy on this page and updating the "Last updated" date. We encourage you to review this Privacy Policy periodically.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Contact Us</h2>
            <p>
              If you have any questions about this Privacy Policy or our privacy practices, please contact us:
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

export default PrivacyPage;
