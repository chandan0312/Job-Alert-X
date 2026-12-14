import { Link } from 'react-router-dom'
import SEOHead from '../components/SEOHead.jsx'

export default function PrivacyPage() {
  return (
    <div className="animate-fade-in max-w-3xl mx-auto space-y-6">
      <SEOHead
        title="Privacy Policy — Job Alert X"
        description="Privacy Policy for Job Alert X. Learn how we collect, use, and protect your personal information when you use our government job notification portal."
        canonical="https://jobalertx.com/privacy"
      />

      <nav className="flex items-center gap-1 text-[12.5px] text-ink-faint flex-wrap">
        <Link to="/" className="hover:text-brand-600">Home</Link>
        <span>/</span>
        <span className="text-ink-muted">Privacy Policy</span>
      </nav>

      <div className="card p-6 sm:p-8 space-y-6">
        <header>
          <h1 className="text-2xl font-extrabold text-ink">Privacy Policy</h1>
          <p className="mt-1 text-[13px] text-ink-muted">
            Last updated: <time dateTime="2026-12-13">13 December 2026</time>
          </p>
        </header>

        {[
          {
            heading: '1. Information We Collect',
            body: `Job Alert X collects minimal personal information. When you create an account, we collect your name, email address, and (optionally) a profile picture. We also collect anonymous usage data through Google Analytics (page views, device type, country) to improve the website. We do not collect sensitive personal information such as Aadhaar numbers, bank details, or payment information directly — any application fees are paid directly on official government portals.`,
          },
          {
            heading: '2. How We Use Your Information',
            body: `We use your email address solely to authenticate your account. We use anonymous analytics data to understand which content is most useful to our users so we can improve it. We never sell, rent, or share your personal information with third parties for marketing purposes.`,
          },
          {
            heading: '3. Cookies & Consent Preferences',
            body: `We use cookies and browser storage for: (a) essential site preferences (such as dark/light theme and cookie consent choice), (b) Google Analytics measurement (only when analytics consent is granted), and (c) Google AdSense advertising (only when advertising consent is granted). You can accept or decline optional cookies at any time using our cookie consent banner or your browser settings.`,
          },
          {
            heading: '4. Google AdSense & Third-Party Advertising',
            body: `Job Alert X uses Google AdSense to display advertisements. Third-party vendors, including Google, use cookies to serve ads based on a user's prior visits to this website or other websites. Google's use of advertising cookies enables it and its partners to serve ads to users based on their visit to Job Alert X and/or other sites on the Internet. Users may opt out of personalized advertising by visiting Google Ads Settings (https://adssettings.google.com/) or by visiting www.aboutads.info/choices/.`,
          },
          {
            heading: '5. Other Third-Party Services',
            body: `Job Alert X also uses Google Analytics (aggregated traffic analytics), Google Fonts (typography), and Google Sign-In (optional authentication). All official application, admit card, and result links redirect to external government portals governed by their own privacy policies.`,
          },
          {
            heading: '6. Data Retention',
            body: `Account data is retained for as long as your account is active. You may request deletion of your account and associated data by emailing jobalertx365@gmail.com. Anonymous analytics data is retained per Google Analytics' standard retention periods.`,
          },
          {
            heading: '7. Security',
            body: `We use HTTPS encryption for all data transmission. Passwords are hashed using industry-standard algorithms. We do not store any payment information on our servers.`,
          },
          {
            heading: '8. Children\'s Privacy',
            body: `Job Alert X is intended for users aged 18 and above. We do not knowingly collect personal information from children under 18. If you believe a child has provided us with personal information, please contact us and we will delete it.`,
          },
          {
            heading: '9. Changes to This Policy',
            body: `We may update this Privacy Policy from time to time. We will notify users of significant changes by updating the "Last updated" date at the top of this page. Continued use of the site after changes constitutes acceptance of the updated policy.`,
          },
          {
            heading: '10. Contact',
            body: `For any privacy-related questions or requests, please contact us at jobalertx365@gmail.com or through our Contact page.`,
          },
        ].map(({ heading, body }) => (
          <section key={heading} className="space-y-2">
            <h2 className="text-[16px] font-bold text-ink">{heading}</h2>
            <p className="text-[14px] leading-relaxed text-ink-soft">{body}</p>
          </section>
        ))}

        <div className="flex flex-wrap justify-center gap-4 text-[12.5px] text-ink-faint py-2">
          <Link to="/terms" className="hover:text-brand-600 transition-colors">Terms of Service</Link>
          <Link to="/disclaimer" className="hover:text-brand-600 transition-colors">Disclaimer</Link>
          <Link to="/contact" className="hover:text-brand-600 transition-colors">Contact Us</Link>
          <Link to="/about" className="hover:text-brand-600 transition-colors">About Us</Link>
          <Link to="/editorial-policy" className="hover:text-brand-600 transition-colors">Editorial Policy</Link>
          <Link to="/fact-checking-policy" className="hover:text-brand-600 transition-colors">Fact-Checking Policy</Link>
          <Link to="/corrections-policy" className="hover:text-brand-600 transition-colors">Corrections Policy</Link>
        </div>
      </div>
    </div>
  )
}
