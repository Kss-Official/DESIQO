import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Clock,
  Mail,
  ShieldAlert,
  Trash2,
  Unlink,
} from "lucide-react";
import LegalPageLayout, {
  LegalBulletList,
  LegalContactCard,
} from "@/components/LegalPageLayout";
import DeletedStatusBanner from "./DeletedStatusBanner";

export const metadata: Metadata = {
  title: "Data Deletion Instructions | DesiQo",
  description:
    "How to request deletion of your DESIQO account, personal data, workspace assets, and connected social media tokens.",
  openGraph: {
    title: "Data Deletion Instructions | DesiQo",
    description:
      "How to request deletion of your DESIQO account, personal data, workspace assets, and connected social media tokens.",
    url: "https://desi-qo-kss-project.vercel.app/data-deletion",
    type: "website",
  },
};

interface DeletionSection {
  id: string;
  number: string;
  title: string;
  paragraphs?: string[];
  numberedSteps?: string[];
  bullets?: string[];
  closing?: string[];
  isEmailSection?: boolean;
  isContactSection?: boolean;
}

const DELETION_SECTIONS: DeletionSection[] = [
  {
    id: "introduction",
    number: "01",
    title: "Introduction",
    paragraphs: [
      "At DESIQO, we respect your privacy and give users control over their personal information.",
      "If you wish to delete your DESIQO account and associated personal data, you can submit a data deletion request by following the instructions below.",
    ],
  },
  {
    id: "how-to-request",
    number: "02",
    title: "How to Request Account Deletion",
    paragraphs: ["To request the deletion of your DESIQO account:"],
    numberedSteps: [
      "Log in to your DESIQO account.",
      "Go to the Settings section.",
      "Find the Account Deletion or Delete Account option.",
      "Click on Request Account Deletion.",
      "Confirm your deletion request.",
      "Alternatively, contact our support team using the email address provided below.",
    ],
  },
  {
    id: "information-deleted",
    number: "03",
    title: "Information That Will Be Deleted",
    paragraphs: [
      "Once your deletion request is verified and processed, we will delete or anonymize the following information, subject to applicable legal requirements:",
    ],
    bullets: [
      "Personal information, such as your name and email address.",
      "DESIQO account and profile information.",
      "Connected social media account tokens and authorization data.",
      "Saved business profile information.",
      "Generated social media posts and associated content.",
      "Uploaded media and event calendar files.",
      "Other personal information associated with your account, where applicable.",
    ],
  },
  {
    id: "social-disconnection",
    number: "04",
    title: "Social Media Account Disconnection",
    paragraphs: ["When your DESIQO account deletion request is processed:"],
    bullets: [
      "Your connected social media accounts will be disconnected from DESIQO.",
      "Stored access tokens and authorization credentials will be deleted.",
      "DESIQO will no longer access your connected social media accounts.",
    ],
    closing: [
      "Please note that deleting your DESIQO account does not automatically delete content already published on Facebook, Instagram, LinkedIn, or X (Twitter). You may need to delete that content separately through the respective platform.",
    ],
  },
  {
    id: "deletion-timeline",
    number: "05",
    title: "Data Deletion Timeline",
    paragraphs: [
      "We will review and verify your request before processing it.",
      "Eligible deletion requests will generally be processed within 30 days, unless a longer period is permitted or required by applicable law.",
      "Some information may be retained where necessary to comply with legal obligations, resolve disputes, or enforce agreements.",
    ],
  },
  {
    id: "email-request",
    number: "06",
    title: "Request Data Deletion Through Email",
    isEmailSection: true,
    paragraphs: [
      "If you cannot access your DESIQO account, you can request account deletion by contacting our support team.",
    ],
    closing: [
      "Please include your registered email address and a request to delete your account.",
      "Do not send your password or social media access tokens.",
    ],
  },
  {
    id: "contact-information",
    number: "07",
    title: "Contact Information",
    isContactSection: true,
    paragraphs: [
      "For questions regarding account deletion or personal data, contact:",
    ],
  },
];

const KEY_GUARANTEES = [
  "Connected social tokens and authorization credentials are erased.",
  "Account profile, posts, media assets, and event files are removed.",
  "You never need to send passwords or access tokens by email.",
];

/**
 * Dedicated public Data Deletion Instructions page aligned with the DESIQO theme.
 */
export default function DataDeletionPage() {
  return (
    <LegalPageLayout
      activePath="/data-deletion"
      eyebrowIcon={<Trash2 size={13} />}
      title="Data Deletion Instructions"
      introParagraphs={[
        "At DESIQO, we respect your privacy and give users control over their personal information.",
        "If you wish to delete your DESIQO account and associated personal data, follow the self-service steps in your dashboard Settings or submit an email deletion request below.",
      ]}
      heroActions={
        <>
          <Link
            href="/dashboard?section=settings"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#590907] hover:bg-[#3B0605] text-[#FAF4EB] text-xs font-bold tracking-wider uppercase transition-colors shadow-xs"
          >
            <Trash2 size={13} />
            <span>Open Account Settings</span>
          </Link>
          <a
            href="mailto:desiqokss26@gmail.com?subject=Request%20for%20DESIQO%20Account%20and%20Data%20Deletion"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[#590907]/25 bg-white/85 hover:bg-white text-[#590907] text-xs font-bold tracking-wider uppercase transition-colors"
          >
            <Mail size={13} />
            <span>Email Support</span>
          </a>
        </>
      }
      summaryIcon={<Unlink size={16} />}
      summaryEyebrow="Deletion Scope"
      summaryTitle="What Happens on Deletion"
      summaryItems={KEY_GUARANTEES}
      summaryFooter={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <Clock size={12} />
            <span>Timeline: Up to 30 days</span>
          </span>
          <Link
            href="/privacy-policy"
            className="font-semibold text-[#590907] hover:underline underline-offset-4"
          >
            Privacy Policy →
          </Link>
        </div>
      }
      tocTitle="Deletion Guide"
      tocItems={DELETION_SECTIONS.map(({ id, number, title }) => ({
        id,
        number,
        title,
      }))}
      topBanner={
        <Suspense fallback={null}>
          <DeletedStatusBanner />
        </Suspense>
      }
    >
      {DELETION_SECTIONS.map((section) => (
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

          {section.numberedSteps && section.numberedSteps.length > 0 && (
            <ol className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-0.5">
              {section.numberedSteps.map((step, idx) => (
                <li
                  key={step}
                  className="flex items-start gap-2.5 rounded-xl border border-[#EADBCC]/80 bg-white/80 px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed text-[#3A1A19]/90"
                >
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#590907] text-[#FAF4EB] font-mono text-[10px] font-bold shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          )}

          {section.bullets && section.bullets.length > 0 && (
            <LegalBulletList items={section.bullets} />
          )}

          {section.isEmailSection && (
            <div className="rounded-xl border border-[#EADBCC] bg-white/85 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm text-[#3A1A19]">
              <div className="flex items-start gap-2">
                <Mail size={15} className="text-[#590907] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="font-semibold text-[#4B0807] mr-1.5">
                    Email:
                  </span>
                  <a
                    href="mailto:desiqokss26@gmail.com?subject=Request%20for%20DESIQO%20Account%20and%20Data%20Deletion"
                    className="text-[#590907] hover:underline underline-offset-4 break-all font-medium"
                  >
                    desiqokss26@gmail.com
                  </a>
                </div>
              </div>
              <div>
                <span className="font-semibold text-[#4B0807] mr-1.5">
                  Subject:
                </span>
                <span>Request for DESIQO Account and Data Deletion</span>
              </div>
            </div>
          )}

          {section.isContactSection && <LegalContactCard />}

          {section.closing && section.closing.length > 0 && (
            <div
              className={
                section.isEmailSection
                  ? "rounded-xl bg-[#FEF2F2]/75 border border-[#FECACA]/80 p-3.5 space-y-1.5"
                  : "pt-2.5 border-t border-[#EADBCC]/70 space-y-1.5"
              }
            >
              {section.closing.map((c, idx) => (
                <p
                  key={c}
                  className={`text-xs sm:text-[13px] leading-relaxed ${
                    section.isEmailSection && idx === 1
                      ? "text-[#B91C1C] font-semibold flex items-start gap-1.5"
                      : section.id === "social-disconnection"
                        ? "text-[#590907]/90 font-medium flex items-start gap-1.5"
                        : "text-[#590907]/90 font-medium"
                  }`}
                >
                  {section.isEmailSection && idx === 1 && (
                    <ShieldAlert size={14} className="shrink-0 mt-0.5" />
                  )}
                  {section.id === "social-disconnection" && (
                    <AlertTriangle
                      size={14}
                      className="shrink-0 mt-0.5 text-[#B45309]"
                    />
                  )}
                  <span>{c}</span>
                </p>
              ))}
            </div>
          )}
        </section>
      ))}
    </LegalPageLayout>
  );
}
