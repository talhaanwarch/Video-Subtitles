import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { useDynamicEmail } from '@/hooks/useDynamicEmail';
import { useForceDarkTheme } from '@/hooks/useForceDarkTheme';

const TermsPage = () => {
  useForceDarkTheme();
  // Dynamically set email addresses to prevent scraping
  useDynamicEmail();

  return (
    <div className="min-h-screen bg-background">
      <Header showAuth={true} />
      <div className="container mx-auto px-4 py-16 max-w-4xl">
        <div className="mb-12">
          <h1 className="text-4xl font-bold mb-4">Terms of Service</h1>
          <p className="text-muted-foreground">
            Last updated: {new Date().toLocaleDateString()}
          </p>
        </div>

        <div className="prose prose-gray dark:prose-invert max-w-none space-y-8">
          <section>
            <h2 className="text-2xl font-semibold mb-4">Agreement to Terms</h2>
            <p>
              By accessing and using autovidify ("the Service"), you accept and agree to be bound by the terms and provision of this agreement. This constitutes a legally binding contract between you and autovidify. If you do not agree to abide by the above, please do not use this service.
            </p>
            <p className="mt-4">
              Creating an account or accessing our services constitutes your explicit acknowledgment, understanding, and binding agreement to all terms and conditions outlined in this Terms of Service and our Privacy Policy.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Service Description</h2>
            <p>
              autovidify provides AI-powered video and audio processing services, including but not limited to:
            </p>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li>Automatic subtitle generation using advanced speech-to-text technology</li>
              <li>Multi-language translation services</li>
              <li>Audio processing and enhancement</li>
              <li>Video format conversion with subtitle embedding</li>
              <li>File storage and retrieval through third-party infrastructure</li>
            </ul>
            <p>
              Our service utilizes external APIs and third-party providers for core functionalities, including subtitle generation and data storage.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Data Storage and Security</h2>
            <p className="mb-4">
              User data and uploaded content are stored using third-party services, specifically Supabase and Amazon S3. While we implement reasonable security measures, we explicitly disclaim any warranty of uninterrupted or error-free service.
            </p>
            <p className="mb-4">
              autovidify shall not be held liable for any data loss, corruption, unauthorized access, or leakage resulting from:
            </p>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li>Technical failures or system malfunctions</li>
              <li>Security breaches of third-party service providers</li>
              <li>Acts of third parties beyond our direct control</li>
              <li>Force majeure events or circumstances beyond our reasonable control</li>
              <li>Any other cause beyond our direct control</li>
            </ul>
            <p>
              While we strive to maintain security standards, no method of data storage or transmission over the internet is 100% secure, and we cannot guarantee absolute security of your data.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">User Content and Responsibility</h2>
            <p className="mb-4">
              autovidify operates as a passive conduit for user-generated content and disclaims all responsibility for the nature, legality, or quality of data uploaded by users.
            </p>
            <p className="mb-4">
              By using our service, you affirm that:
            </p>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li>You have all necessary rights, permissions, and authority to upload your content</li>
              <li>You are solely responsible for any consequences arising from your uploaded content</li>
              <li>Your content does not violate any applicable laws or third-party rights</li>
            </ul>
            <p className="mb-4 font-semibold">
              Important Notice Regarding Sensitive Information:
            </p>
            <p className="mb-4">
              We strongly prohibit the uploading of sensitive, confidential, or personally identifiable information. Users should exercise extreme caution and understand that they do so entirely at their own risk. autovidify assumes no responsibility for the protection of such information.
            </p>
            <p>
              You acknowledge that autovidify does not monitor, screen, or approve user content in advance, and we are not responsible for the content uploaded by users of our service.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Third-Party Services and Liability</h2>
            <p className="mb-4">
              Our service utilizes external APIs for core functionalities, such as subtitle generation. These third-party providers are essential to our service delivery.
            </p>
            <p className="mb-4">
              autovidify shall not be liable for any failures, inaccuracies, interruptions, or data handling issues originating from these third-party providers. This includes but is not limited to:
            </p>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li>Inaccurate subtitle generation or translation</li>
              <li>Service interruptions from third-party APIs</li>
              <li>Data handling practices of third-party providers</li>
              <li>Changes in third-party service terms or capabilities</li>
            </ul>
            <p>
              Users agree that their reliance on such third-party services is at their own sole risk, and autovidify makes no representations or warranties regarding the performance or reliability of these services.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Data Usage and Intellectual Property</h2>
            <p className="mb-4 font-semibold">
              Commitment Regarding Machine Learning:
            </p>
            <p className="mb-4">
              We state unequivocally that user data and uploaded content will not be used for training, fine-tuning, or improving any machine learning models or internal systems. Your content is processed solely for the purpose of providing the services you request.
            </p>
            <p className="mb-4">
              Regarding intellectual property:
            </p>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li>You retain ownership of your original content</li>
              <li>You grant autovidify a limited, non-exclusive license to operate and provide the service</li>
              <li>This license includes the right to process, store temporarily, and generate derivative works (subtitles, translations) as necessary to provide the service</li>
              <li>We do not claim any ownership rights to your original content</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Limitation of Liability</h2>
            <p className="mb-4">
              To the fullest extent permitted by law, autovidify shall not be liable for any indirect, incidental, consequential, special, or punitive damages, including but not limited to loss of profits, data, use, goodwill, or other intangible losses.
            </p>
            <p className="mb-4">
              Our aggregate liability to you for all claims arising from or relating to the use of the service shall be limited to the greater of:
            </p>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li>The amount paid by you to autovidify in the preceding three (3) months, if any</li>
              <li>A nominal fee of $100 USD if the service is provided free of charge</li>
            </ul>
            <p>
              This limitation applies to all causes of action, whether based on contract, tort, statute, or any other legal theory, and whether or not autovidify has been advised of the possibility of such damages.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Indemnification</h2>
            <p className="mb-4">
              You agree to defend, indemnify, and hold harmless autovidify, its affiliates, officers, directors, employees, and agents from and against any and all claims, damages, obligations, losses, liabilities, costs or debt, and expenses (including but not limited to attorney's fees).
            </p>
            <p>
              This indemnification covers claims arising from:
            </p>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li>Your use of the service</li>
              <li>Your violation of these terms</li>
              <li>Your violation of any rights of a third party</li>
              <li>Your upload or processing of content that violates any law or regulation</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">User Accounts</h2>
            <p className="mb-4">When you create an account with us, you must provide information that is accurate, complete, and current at all times. You are responsible for:</p>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li>Safeguarding your account credentials</li>
              <li>All activities that occur under your account</li>
              <li>Notifying us immediately of any unauthorized use</li>
              <li>Maintaining the security of your password</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Acceptable Use Policy</h2>
            <p className="mb-4">You agree not to use the service to:</p>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li>Upload illegal, harmful, or offensive content</li>
              <li>Violate any laws or regulations</li>
              <li>Infringe on intellectual property rights</li>
              <li>Distribute malware or harmful software</li>
              <li>Attempt to gain unauthorized access to our systems</li>
              <li>Use the service for any fraudulent purpose</li>
              <li>Interfere with or disrupt the service</li>
              <li>Upload sensitive personal information about others without consent</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Service Availability</h2>
            <p>
              We strive to provide reliable service, but we do not guarantee that the service will be available at all times. We may perform maintenance, updates, or experience technical difficulties that temporarily affect service availability. The service is provided "as is" and "as available" without any warranties.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Subscription and Payment</h2>
            <p className="mb-4">
              Some features of our service may require payment. By subscribing to paid features:
            </p>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li>You agree to pay all applicable fees</li>
              <li>Subscriptions automatically renew unless cancelled</li>
              <li>We reserve the right to change pricing with notice</li>
              <li>Refunds are provided at our discretion</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Privacy Policy</h2>
            <p>
              Your privacy is important to us. Please review our Privacy Policy, which also governs your use of the Service, to understand our practices regarding your data.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Termination</h2>
            <p>
              We may terminate or suspend your account immediately, without prior notice or liability, for any reason whatsoever, including without limitation if you breach the Terms. Upon termination, your right to use the Service will cease immediately.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Governing Law</h2>
            <p>
              These terms and conditions are governed by and construed in accordance with the laws of California, United States, and you irrevocably submit to the exclusive jurisdiction of the courts in that state or location.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Changes to Terms</h2>
            <p>
              We reserve the right, at our sole discretion, to modify or replace these Terms at any time. If a revision is material, we will try to provide at least 30 days notice prior to any new terms taking effect. Your continued use of the service after such changes constitutes your acceptance of the new terms.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Contact Information</h2>
            <p>
              If you have any questions about these Terms of Service, please contact us:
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

export default TermsPage;
