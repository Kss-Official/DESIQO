import type { Metadata } from "next";
import Link from "next/link";
import { FileText, Scale } from "lucide-react";
import LegalPageLayout, {
  LegalBulletList,
  LegalContactCard,
} from "@/components/LegalPageLayout";

export const metadata: Metadata = {
  title: "Terms & Conditions | DesiQo",
  description:
    "Terms & Conditions governing access to and use of the DESIQO social media automation platform, AI content generation, and integrations.",
};

interface TermsBlock {
  paragraphs?: string[];
  bullets?: string[];
}

interface TermsSection {
  id: string;
  number: string;
  title: string;
  blocks: TermsBlock[];
  hasPrivacyLink?: boolean;
  isContact?: boolean;
}

const TERMS_SECTIONS: TermsSection[] = [
  {
    id: "introduction",
    number: "01",
    title: "Introduction",
    blocks: [
      {
        paragraphs: [
          "Welcome to DESIQO.",
          "DESIQO is a social media automation platform designed to help businesses and startups manage their social media activities, generate AI-powered content, schedule posts, and manage connected social media accounts from one platform.",
          "By accessing or using our website, application, or services, you agree to comply with these Terms & Conditions. If you do not agree with these terms, please do not use our services.",
        ],
      },
    ],
  },
  {
    id: "acceptance-of-terms",
    number: "02",
    title: "Acceptance of Terms",
    blocks: [
      {
        paragraphs: [
          "By registering for an account or using DESIQO, you confirm that:",
        ],
        bullets: [
          "You have read and understood these Terms & Conditions.",
          "You agree to follow all applicable rules and regulations.",
          "You will provide accurate and updated information.",
          "You are authorized to use the social media accounts you connect to DESIQO.",
        ],
      },
    ],
  },
  {
    id: "user-account-registration",
    number: "03",
    title: "User Account and Registration",
    blocks: [
      {
        paragraphs: [
          "To access certain DESIQO features, users may need to create an account.",
          "Users are responsible for:",
        ],
        bullets: [
          "Providing accurate registration information.",
          "Maintaining the confidentiality of their login credentials.",
          "Keeping their account information updated.",
          "Not sharing account access with unauthorized individuals.",
          "Informing DESIQO if they notice unauthorized account activity.",
        ],
      },
      {
        paragraphs: [
          "DESIQO reserves the right to restrict or suspend accounts involved in misuse or violations of these terms.",
        ],
      },
    ],
  },
  {
    id: "services-provided",
    number: "04",
    title: "Services Provided by DESIQO",
    blocks: [
      {
        paragraphs: ["DESIQO may provide the following services:"],
        bullets: [
          "Social Media Account Integration.",
          "AI-Powered Content Generation.",
          "AI-Generated Marketing Images.",
          "Social Media Post Management.",
          "Post Scheduling and Publishing.",
          "Event Calendar Management.",
          "Social Media Analytics and Reports.",
          "Customer Content Review and Approval.",
          "Business Profile and Brand Management.",
        ],
      },
      {
        paragraphs: [
          "Features may be updated, improved, or modified from time to time.",
        ],
      },
    ],
  },
  {
    id: "social-media-integration",
    number: "05",
    title: "Social Media Account Integration",
    blocks: [
      {
        paragraphs: [
          "DESIQO allows users to connect supported third-party social media platforms, including:",
        ],
        bullets: ["Facebook", "Instagram", "X (Twitter)", "LinkedIn"],
      },
      {
        paragraphs: [
          "By connecting a social media account, you authorize DESIQO to access the permissions required for the selected services.",
          "Users agree that:",
        ],
        bullets: [
          "They must own or have proper authorization to access connected accounts.",
          "They must comply with the respective platform's terms and policies.",
          "They are responsible for maintaining valid access permissions.",
          "They may disconnect their social media accounts at any time, subject to applicable technical limitations.",
        ],
      },
      {
        paragraphs: [
          "DESIQO is not responsible for changes, restrictions, or service interruptions caused by third-party platforms.",
        ],
      },
    ],
  },
  {
    id: "ai-generated-content",
    number: "06",
    title: "AI-Generated Content",
    blocks: [
      {
        paragraphs: [
          "DESIQO provides AI-powered tools to generate social media content and marketing images.",
          "Users acknowledge that:",
        ],
        bullets: [
          "AI-generated content may require manual review and editing.",
          "Users are responsible for checking generated content before publishing.",
          "DESIQO does not guarantee that AI-generated content will always be accurate or error-free.",
          "Users must ensure that generated content does not violate copyright, trademark, or other applicable laws.",
        ],
      },
      {
        paragraphs: [
          "Users are responsible for the content they approve and publish.",
        ],
      },
    ],
  },
  {
    id: "content-approval-publishing",
    number: "07",
    title: "Content Approval and Publishing",
    blocks: [
      {
        paragraphs: [
          "DESIQO may provide content review and approval features before publishing posts.",
          "Users are responsible for:",
        ],
        bullets: [
          "Reviewing generated posts before approval.",
          "Checking captions, images, hashtags, and other content.",
          "Approving or rejecting content as required.",
          "Ensuring that scheduled posts are appropriate for their business and audience.",
        ],
      },
      {
        paragraphs: [
          "Once a post is approved and published, the user is responsible for its published content.",
          "Publishing may be affected by third-party API availability, account permissions, or platform restrictions.",
        ],
      },
    ],
  },
  {
    id: "user-responsibilities",
    number: "08",
    title: "User Responsibilities",
    blocks: [
      {
        paragraphs: ["Users agree not to:"],
        bullets: [
          "Use DESIQO for illegal or unauthorized activities.",
          "Publish harmful, misleading, or abusive content.",
          "Violate intellectual property rights.",
          "Attempt unauthorized access to the platform.",
          "Distribute spam or malicious content.",
          "Misuse social media integrations.",
          "Interfere with the platform's functionality or security.",
        ],
      },
      {
        paragraphs: [
          "Users are responsible for all activities performed through their accounts.",
        ],
      },
    ],
  },
  {
    id: "subscription-payments",
    number: "09",
    title: "Subscription and Payments",
    blocks: [
      {
        paragraphs: [
          "Certain DESIQO services may require a paid subscription.",
          "Where applicable:",
        ],
        bullets: [
          "Subscription plans and pricing will be displayed on the platform.",
          "Users must provide valid payment information.",
          "Subscription renewals and cancellations will follow the applicable plan terms.",
          "Additional charges, if any, will be communicated before purchase.",
        ],
      },
      {
        paragraphs: [
          "Payment, refund, cancellation, and renewal conditions will be governed by the applicable subscription policy.",
        ],
      },
    ],
  },
  {
    id: "intellectual-property",
    number: "10",
    title: "Intellectual Property Rights",
    blocks: [
      {
        paragraphs: [
          "DESIQO's website, branding, logos, software, design, and platform-related materials are protected by applicable intellectual property laws.",
          "Users retain their rights to content and materials they own or upload, subject to the licenses and permissions necessary to provide DESIQO services.",
          "Users must not copy, reproduce, distribute, or commercially exploit DESIQO's intellectual property without prior authorization.",
        ],
      },
    ],
  },
  {
    id: "third-party-services",
    number: "11",
    title: "Third-Party Services",
    blocks: [
      {
        paragraphs: [
          "DESIQO integrates with external platforms and services to provide its functionality.",
          "These third-party services operate independently and may change their APIs, permissions, policies, or availability.",
          "DESIQO does not control third-party services and is not responsible for their independent operations or policies.",
          "Users should review the applicable third-party terms and privacy policies.",
        ],
      },
    ],
  },
  {
    id: "service-availability",
    number: "12",
    title: "Service Availability",
    blocks: [
      {
        paragraphs: [
          "DESIQO aims to provide reliable and continuous services.",
          "However, we do not guarantee uninterrupted availability.",
          "Services may occasionally be unavailable due to:",
        ],
        bullets: [
          "Scheduled maintenance.",
          "Technical issues.",
          "Server or network failures.",
          "Third-party API restrictions.",
          "Security updates or other operational requirements.",
        ],
      },
    ],
  },
  {
    id: "limitation-of-liability",
    number: "13",
    title: "Limitation of Liability",
    blocks: [
      {
        paragraphs: [
          "To the extent permitted by applicable law, DESIQO shall not be responsible for indirect or consequential losses arising from the use or inability to use its services.",
          "DESIQO does not guarantee specific business results, marketing performance, audience growth, or social media engagement.",
          "Nothing in these terms excludes liability that cannot legally be excluded under applicable law.",
        ],
      },
    ],
  },
  {
    id: "account-suspension-termination",
    number: "14",
    title: "Account Suspension and Termination",
    blocks: [
      {
        paragraphs: [
          "DESIQO reserves the right to suspend or terminate accounts if users:",
        ],
        bullets: [
          "Violate these Terms & Conditions.",
          "Engage in fraudulent or illegal activities.",
          "Misuse platform features.",
          "Create security risks for the platform or other users.",
        ],
      },
      {
        paragraphs: [
          "Users may request account closure by contacting DESIQO.",
          "Any outstanding obligations and applicable data retention requirements will continue to apply after account termination.",
        ],
      },
    ],
  },
  {
    id: "privacy-data-protection",
    number: "15",
    title: "Privacy and Data Protection",
    hasPrivacyLink: true,
    blocks: [
      {
        paragraphs: [
          "Your use of DESIQO is also governed by our Privacy Policy.",
          "We explain how personal information is collected, used, stored, and protected in our Privacy Policy.",
          "Please review our Privacy Policy before using the platform.",
        ],
      },
    ],
  },
  {
    id: "changes-to-terms",
    number: "16",
    title: "Changes to These Terms",
    blocks: [
      {
        paragraphs: [
          "DESIQO reserves the right to update or modify these Terms & Conditions when necessary.",
          "Updated terms will be published on our website with a revised effective date.",
          "Continued use of DESIQO after changes become effective will be subject to the updated terms, to the extent permitted by applicable law.",
        ],
      },
    ],
  },
  {
    id: "governing-law",
    number: "17",
    title: "Governing Law",
    blocks: [
      {
        paragraphs: [
          "These Terms & Conditions shall be governed by the applicable laws of India, subject to applicable legal requirements.",
          "Any disputes arising from the use of DESIQO shall be handled by the competent courts having jurisdiction, subject to applicable law.",
        ],
      },
    ],
  },
  {
    id: "contact-information",
    number: "18",
    title: "Contact Information",
    isContact: true,
    blocks: [
      {
        paragraphs: [
          "If you have questions or concerns regarding these Terms & Conditions, please contact us.",
        ],
      },
    ],
  },
];

const KEY_HIGHLIGHTS = [
  "Users review and approve generated posts prior to publishing.",
  "You retain rights to content and materials you own or upload.",
  "Supported integrations include Facebook, Instagram, X (Twitter), and LinkedIn.",
];

/**
 * Dedicated public Terms & Conditions page aligned with the DESIQO website theme.
 */
export default function TermsAndConditionsPage() {
  return (
    <LegalPageLayout
      activePath="/terms-and-conditions"
      eyebrowIcon={<Scale size={13} />}
      title="Terms & Conditions"
      welcomeLine="Welcome to DESIQO."
      introParagraphs={[
        "DESIQO is a social media automation platform designed to help businesses and startups manage their social media activities, generate AI-powered content, schedule posts, and manage connected social media accounts from one platform.",
        "By accessing or using our website, application, or services, you agree to comply with these Terms & Conditions.",
      ]}
      summaryIcon={<FileText size={16} />}
      summaryEyebrow="Platform Terms Overview"
      summaryTitle="Usage, Content & Governance"
      summaryItems={KEY_HIGHLIGHTS}
      summaryFooter={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>Governing Law: India</span>
          <Link
            href="/privacy-policy"
            className="font-semibold text-[#590907] hover:underline underline-offset-4"
          >
            Read Privacy Policy →
          </Link>
        </div>
      }
      tocTitle="Terms Sections"
      tocItems={TERMS_SECTIONS.map(({ id, number, title }) => ({
        id,
        number,
        title,
      }))}
    >
      {TERMS_SECTIONS.map((section) => (
        <section
          key={section.id}
          id={section.id}
          className="scroll-mt-24 lg:scroll-mt-2 rounded-2xl border border-[#EADBCC] bg-[#FCF8F2]/95 hover:border-[#590907]/25 transition-colors p-5 sm:p-6 md:p-7 space-y-3.5 shadow-[0_2px_12px_rgba(89,9,7,0.03)]"
        >
          <div className="flex items-center gap-3 pb-2.5 border-b border-[#EADBCC]/80">
            <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#E8D2B5] text-[#590907] font-mono text-xs font-bold shrink-0">
              {section.number}
            </span>
            <h2 className="text-base sm:text-lg font-bold text-[#4B0807]">
              {section.title}
            </h2>
          </div>

          {section.blocks.map((block, bIdx) => (
            <div key={bIdx} className="space-y-2.5">
              {block.paragraphs?.map((p) => (
                <p
                  key={p}
                  className="text-xs sm:text-sm md:text-[15px] leading-relaxed text-[#3A1A19]/90"
                >
                  {p}
                </p>
              ))}

              {block.bullets && block.bullets.length > 0 && (
                <LegalBulletList items={block.bullets} />
              )}
            </div>
          ))}

          {section.isContact && <LegalContactCard />}

          {section.hasPrivacyLink && (
            <div className="pt-2.5 border-t border-[#EADBCC]/70">
              <Link
                href="/privacy-policy"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#590907] hover:underline underline-offset-4"
              >
                <span>View DESIQO Privacy Policy</span>
                <span aria-hidden="true">→</span>
              </Link>
            </div>
          )}
        </section>
      ))}
    </LegalPageLayout>
  );
}
