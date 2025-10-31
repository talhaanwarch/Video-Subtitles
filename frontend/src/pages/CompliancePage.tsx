import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { useDynamicEmail } from '@/hooks/useDynamicEmail';
import { useForceDarkTheme } from '@/hooks/useForceDarkTheme';

const CompliancePage = () => {
  useForceDarkTheme();
  // Dynamically set email addresses to prevent scraping
  useDynamicEmail();

  return (
    <div className="min-h-screen bg-background">
      <Header showAuth={true} />
      <div className="container mx-auto px-4 py-16 max-w-4xl">
        <div className="mb-12">
          <h1 className="text-4xl font-bold mb-4">Compliance & User Responsibilities</h1>
          <p className="text-muted-foreground">
            Last updated: {new Date().toLocaleDateString()}
          </p>
        </div>

        <div className="prose prose-gray dark:prose-invert max-w-none space-y-8">
          <section>
            <h2 className="text-2xl font-semibold mb-4">Introduction</h2>
            <p>
              At autovidify, we believe in transparency and want our users to fully understand their responsibilities when using our service. This Compliance page outlines important information about user obligations, data handling practices, and the limitations of our service.
            </p>
            <p className="mt-4">
              While we strive to provide a valuable service, it's essential that users understand their role in ensuring compliance with applicable laws and regulations.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">User Responsibilities</h2>
            <p className="mb-4">
              As a user of autovidify, you have certain responsibilities to ensure compliance with laws and protect yourself and others:
            </p>
            
            <h3 className="text-xl font-medium mb-3">Content Responsibility</h3>
            <p className="mb-4">
              You are solely responsible for the content you upload to our service. This includes ensuring that:
            </p>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li>You have all necessary rights, permissions, and licenses for the content</li>
              <li>Your content does not infringe on any intellectual property rights</li>
              <li>Your content complies with all applicable laws and regulations</li>
              <li>You have obtained consent from all individuals featured in your content</li>
            </ul>

            <h3 className="text-xl font-medium mb-3">Data Protection Responsibility</h3>
            <p className="mb-4">
              While we implement security measures, you are responsible for:
            </p>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li>Ensuring you do not upload sensitive personal information about others</li>
              <li>Obtaining necessary consents before processing content featuring identifiable individuals</li>
              <li>Complying with data protection laws applicable to your content</li>
              <li>Assessing the risks associated with uploading any content to third-party services</li>
            </ul>

            <h3 className="text-xl font-medium mb-3">Usage Responsibility</h3>
            <p className="mb-4">
              You agree to use our service responsibly and in accordance with all applicable laws, including:
            </p>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li>Copyright and intellectual property laws</li>
              <li>Privacy and data protection regulations</li>
              <li>Content regulations in your jurisdiction</li>
              <li>Terms of service of third-party providers we utilize</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Prohibited Content</h2>
            <p className="mb-4">
              To maintain a safe and compliant service, we prohibit the uploading of content that:
            </p>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li>Contains illegal, harmful, or offensive material</li>
              <li>Violates any applicable laws or regulations</li>
              <li>Infringes on intellectual property rights</li>
              <li>Contains sensitive personal information without consent</li>
              <li>Defames, harasses, or threatens individuals or groups</li>
              <li>Contains false or misleading information</li>
              <li>Violates the rights of minors or vulnerable individuals</li>
            </ul>
            <p>
              By using our service, you confirm that your content does not fall into any of these categories.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Third-Party Service Dependencies</h2>
            <p className="mb-4">
              autovidify relies on third-party services for essential functionality. It's important to understand:
            </p>
            
            <h3 className="text-xl font-medium mb-3">Storage Services</h3>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li><strong>Supabase:</strong> Provides database and authentication services</li>
              <li><strong>Amazon S3:</strong> Provides file storage and content delivery</li>
              <li>These services have their own terms of service and privacy policies</li>
              <li>We cannot control how these third parties handle data breaches or service interruptions</li>
            </ul>

            <h3 className="text-xl font-medium mb-3">Processing Services</h3>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li>We utilize external APIs for subtitle generation and translation</li>
              <li>These services may process your content on their infrastructure</li>
              <li>We cannot guarantee the accuracy or reliability of third-party processing</li>
              <li>Service quality may vary based on third-party provider performance</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Data Handling and Processing</h2>
            <p className="mb-4">
              Understanding how your data is handled is crucial for compliance:
            </p>
            
            <h3 className="text-xl font-medium mb-3">Processing Pipeline</h3>
            <p className="mb-4">
              Your content goes through the following processing stages:
            </p>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li>Upload to our secure servers via third-party infrastructure</li>
              <li>Audio extraction and processing</li>
              <li>Speech-to-text conversion using external APIs</li>
              <li>Optional enhancement and translation using third-party services</li>
              <li>Storage of results on third-party cloud infrastructure</li>
            </ul>

            <h3 className="text-xl font-medium mb-3">Data Processing Limitations</h3>
            <p className="mb-4">
              Please be aware of the following limitations:
            </p>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li>Processing accuracy depends on third-party AI services</li>
              <li>We cannot guarantee the quality or accuracy of generated content</li>
              <li>Processing times may vary based on third-party service availability</li>
              <li>Some content may not be suitable for automated processing</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Risk Acknowledgment</h2>
            <p className="mb-4">
              By using autovidify, you acknowledge and accept the following risks:
            </p>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li>Data may be stored on third-party infrastructure beyond our direct control</li>
              <li>Security breaches of third-party providers could affect your data</li>
              <li>Service interruptions may occur due to third-party dependencies</li>
              <li>Processing results may contain errors or inaccuracies</li>
              <li>Uploaded content may be subject to the terms of third-party services</li>
              <li>We cannot guarantee the complete deletion of data from third-party systems</li>
            </ul>
            <p>
              You use the service at your own risk and should assess these risks carefully before uploading any content.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Compliance with Laws</h2>
            <p className="mb-4">
              Users are responsible for complying with all applicable laws and regulations, including but not limited to:
            </p>
            
            <h3 className="text-xl font-medium mb-3">Data Protection Laws</h3>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li>GDPR (General Data Protection Regulation) for EU users</li>
              <li>CCPA (California Consumer Privacy Act) for California residents</li>
              <li>Other regional data protection regulations</li>
              <li>Industry-specific compliance requirements</li>
            </ul>

            <h3 className="text-xl font-medium mb-3">Content Regulations</h3>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li>Copyright and intellectual property laws</li>
              <li>Content rating and classification requirements</li>
              <li>Broadcast and distribution regulations</li>
              <li>Accessibility requirements</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Best Practices for Users</h2>
            <p className="mb-4">
              To ensure compliance and protect yourself, we recommend:
            </p>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li>Review content carefully before uploading to ensure compliance</li>
              <li>Obtain necessary permissions and consents before processing content</li>
              <li>Avoid uploading sensitive personal information when possible</li>
              <li>Review generated content for accuracy before use</li>
              <li>Keep records of permissions and consents obtained</li>
              <li>Regularly review our terms and policies for updates</li>
              <li>Seek legal advice when unsure about compliance requirements</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Reporting Violations</h2>
            <p className="mb-4">
              If you believe that content on our service violates laws or our terms, please report it to us immediately. We will review reports and take appropriate action as necessary.
            </p>
            <p>
              However, please note that we are not responsible for monitoring user content and may not be able to address all violations immediately.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Limitations of Our Service</h2>
            <p className="mb-4">
              It's important to understand the limitations of autovidify:
            </p>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              <li>We cannot provide legal advice or compliance guidance</li>
              <li>We cannot guarantee the accuracy of AI-generated content</li>
              <li>We cannot control the practices of third-party service providers</li>
              <li>We are not responsible for how users utilize processed content</li>
              <li>We cannot ensure compliance with all applicable laws in all jurisdictions</li>
            </ul>
            <p>
              Users should seek professional advice when dealing with complex legal or compliance issues.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Contact Information</h2>
            <p>
              If you have any questions about compliance or need to report violations, please contact us:
            </p>
            <div className="mt-4 p-4 bg-muted rounded-lg">
              <p><strong>Email:</strong> <span data-email-display></span></p>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Disclaimer</h2>
            <p>
              This Compliance page is provided for informational purposes only and does not constitute legal advice. autovidify is not responsible for ensuring user compliance with applicable laws and regulations. Users should consult with legal professionals to ensure compliance with all relevant laws and regulations.
            </p>
          </section>
        </div>
      </div>

      <Footer />
    </div>
  );
};

export default CompliancePage;