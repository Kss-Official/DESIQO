import type { Metadata } from "next";
import { Lock, ShieldCheck } from "lucide-react";
import LegalPageLayout, { LegalBulletList } from "@/components/LegalPageLayout";

export const metadata: Metadata = {
  title: "Privacy Policy | DesiQo",
  description:
    "Privacy Policy for DesiQo — how we collect, use, store, share, and protect your personal information.",
};

interface PolicySection {
  id: string;
  number: string;
  title: string;
  paragraphs?: string[];
  bullets?: string[];
  closing?: string[];
}

const POLICY_SECTIONS: PolicySection[] = [
  {
    id: "information-we-collect",
    number: "01",
    title: "Information We Collect",
    paragraphs: [
      "Depending on the features you use, we may collect the following information:",
    ],
    bullets: [
      "Personal Information: Name, email address and contact details.",
      "Account Information: Login credentials and account preferences.",
      "Profile Information: Information you choose to provide through your profile.",
      "Social Media Information: Information authorized by you through integrations such as LinkedIn and X (Twitter).",
      "Technical Information: IP address, browser type, device information and usage data.",
    ],
    closing: [
      "We collect only the information required to provide and improve our services.",
    ],
  },
  {
    id: "how-we-use-information",
    number: "02",
    title: "How We Use Your Information",
    paragraphs: ["We may use your information to:"],
    bullets: [
      "Create and manage user accounts.",
      "Provide platform features and services.",
      "Enable authorized social media integrations.",
      "Improve website functionality and user experience.",
      "Communicate important updates and notifications.",
      "Maintain platform security and prevent unauthorized access.",
      "Respond to user queries and support requests.",
    ],
  },
  {
    id: "social-media-integrations",
    number: "03",
    title: "Third-Party Social Media Integrations",
    paragraphs: [
      "Desiqo may provide integrations with third-party platforms such as LinkedIn and X (Twitter).",
      "When you connect your social media account:",
    ],
    bullets: [
      "We request permission to access only the information required for the selected functionality.",
      "We access information according to the permissions you authorize.",
      "We use authorized information only for the purposes explained to you.",
      "We do not request your social media password.",
      "You can revoke access through the respective third-party platform.",
      "You can contact us to request deletion of associated data.",
    ],
    closing: [
      "Your use of these integrations is also subject to the privacy policies and terms of the respective platforms.",
    ],
  },
  {
    id: "information-sharing",
    number: "04",
    title: "Information Sharing & Disclosure",
    paragraphs: [
      "We do not sell personal information to third parties.",
      "We may share limited information with:",
    ],
    bullets: [
      "Service providers that help us operate our platform.",
      "Third-party platforms when you authorize an integration.",
      "Legal or regulatory authorities when required by applicable law.",
    ],
    closing: [
      "We do not share personal information for unrelated purposes without an appropriate legal basis.",
    ],
  },
  {
    id: "data-security",
    number: "05",
    title: "Data Security",
    paragraphs: [
      "We take reasonable technical and organizational measures to protect personal information against unauthorized access, loss, misuse, alteration or disclosure.",
      "However, no internet-based service can guarantee absolute security.",
    ],
  },
  {
    id: "data-retention-deletion",
    number: "06",
    title: "Data Retention & Deletion",
    paragraphs: [
      "We retain personal information only for as long as necessary to provide our services and fulfill applicable legal requirements.",
      "Users may request access, correction or deletion of their personal information by contacting us.",
      "Once a valid deletion request is processed, we will delete the relevant information unless retention is legally required.",
    ],
  },
  {
    id: "cookies-technologies",
    number: "07",
    title: "Cookies & Similar Technologies",
    paragraphs: ["Desiqo may use cookies and similar technologies to:"],
    bullets: [
      "Improve website performance.",
      "Understand website usage.",
      "Remember user preferences.",
      "Maintain website security.",
    ],
    closing: ["Users can manage cookies through their browser settings."],
  },
  {
    id: "your-privacy-rights",
    number: "08",
    title: "Your Privacy Rights",
    paragraphs: [
      "Depending on applicable laws, you may have the right to:",
    ],
    bullets: [
      "Request information about your personal data.",
      "Request correction of inaccurate information.",
      "Request deletion of personal information.",
      "Withdraw consent where applicable.",
      "Raise privacy-related complaints.",
    ],
    closing: ["To exercise these rights, contact us using the details below."],
  },
  {
    id: "external-services",
    number: "09",
    title: "External Services & Links",
    paragraphs: [
      "Our platform may contain links or integrations with third-party services.",
      "Desiqo is not responsible for the privacy practices of external websites or platforms. We encourage users to review their respective privacy policies.",
    ],
  },
];

const KEY_COMMITMENTS = [
  "We do not sell personal information to third parties.",
  "We do not request your social media password.",
  "We collect only the information required to provide and improve our services.",
];

/**
 * Dedicated public Privacy Policy page aligned with the DESIQO layout grid.
 */
export default function PrivacyPolicyPage() {
  return (
    <LegalPageLayout
      activePath="/privacy-policy"
      eyebrowIcon={<ShieldCheck size={13} />}
      title="Privacy Policy"
      welcomeLine="Welcome to Desiqo."
      introParagraphs={[
        "Desiqo is a technology platform designed to help users access digital services and manage their interactions with supported platforms.",
        "We respect your privacy and are committed to protecting your personal information. This Privacy Policy explains how we collect, use, store, share and protect your information when you use our website, application or services.",
      ]}
      summaryIcon={<Lock size={16} />}
      summaryEyebrow="Core Principles"
      summaryTitle="Privacy & Data Protection"
      summaryItems={KEY_COMMITMENTS}
      summaryFooter={
        <span>
          Kalpanaaa Software Solutions · Supported integrations include LinkedIn
          &amp; X (Twitter)
        </span>
      }
      tocTitle="Policy Sections"
      tocItems={POLICY_SECTIONS.map(({ id, number, title }) => ({
        id,
        number,
        title,
      }))}
    >
      {POLICY_SECTIONS.map((section) => (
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

          {section.paragraphs?.map((p) => (
            <p
              key={p}
              className="text-xs sm:text-sm md:text-[15px] leading-relaxed text-[#3A1A19]/90"
            >
              {p}
            </p>
          ))}

          {section.bullets && section.bullets.length > 0 && (
            <LegalBulletList items={section.bullets} boldPrefix />
          )}

          {section.closing && section.closing.length > 0 && (
            <div className="pt-2.5 border-t border-[#EADBCC]/70 space-y-1">
              {section.closing.map((c) => (
                <p
                  key={c}
                  className="text-xs sm:text-[13px] text-[#590907]/90 font-medium leading-relaxed"
                >
                  {c}
                </p>
              ))}
            </div>
          )}
        </section>
      ))}
    </LegalPageLayout>
  );
}
