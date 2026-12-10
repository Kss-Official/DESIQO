"use client";

import React from "react";
import { Share2 } from "lucide-react";
import { StartupManagementSection } from "./StartupManagementSection";
import { SocialMediaManagementSection } from "./SocialMediaManagementSection";
import { StartupDetailsView } from "./StartupDetailsView";
import { AiAgentsUsageSection } from "./AiAgentsUsageSection";
import { AnalyticsReportsSection } from "./AnalyticsReportsSection";
import { ContentCampaignsSection } from "./ContentCampaignsSection";
import { NotificationsSection } from "./NotificationsSection";
import { ActivityLogsSection } from "./ActivityLogsSection";
import { AdminSettingsSection } from "./AdminSettingsSection";
import {
  AdminActivityLogItem,
  AdminNotificationItem,
  AdminSectionId,
  AdminStartupItem,
} from "./adminData";

export function RocketTrendIllustration() {
  return (
    <svg
      viewBox="0 0 180 100"
      className="w-36 h-20 mx-auto select-none"
      aria-hidden="true"
    >
      {/* Left & Right Soft Pink Clouds */}
      <path
        d="M28 84c-8 0-14-5-14-12 0-6 5-11 11-12 3-10 12-17 23-17 9 0 17 5 21 13 3-2 7-3 11-3 10 0 18 8 18 17 0 6-3 11-8 14H28Z"
        fill="#FADCDC"
        opacity="0.7"
      />
      <path
        d="M96 84c-6 0-11-4-11-9 0-5 4-9 9-9 2-8 9-14 18-14 8 0 14 5 17 12 3-2 6-2 9-2 8 0 15 6 15 14 0 5-3 8-7 8H96Z"
        fill="#FADCDC"
        opacity="0.7"
      />
      {/* Exhaust Plume */}
      <path
        d="M72 64c-6 7-8 16-5 20 4-3 9-7 13-13l-8-7Z"
        fill="#F49D98"
      />
      {/* Tilted Rocket Body */}
      <g transform="translate(94, 44) rotate(36)">
        <path
          d="M0-30c10 9 13 24 13 38H-13c0-14 3-29 13-38Z"
          fill="#FFFDFB"
          stroke="#B31D3A"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M0-30c6 5 10 12 11 20H-11c1-8 5-15 11-20Z"
          fill="#E11D48"
        />
        {/* Side Fins */}
        <path
          d="M-13 0l-9 12h9V0Zm26 0l9 12h-9V0Z"
          fill="#F43F5E"
          stroke="#B31D3A"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Window */}
        <circle
          cx="0"
          cy="-4"
          r="5"
          fill="#FCE7F3"
          stroke="#B31D3A"
          strokeWidth="2.2"
        />
      </g>
    </svg>
  );
}

export function EmptyActivitiesIllustration() {
  return (
    <svg
      viewBox="0 0 160 110"
      className="w-32 h-22 mx-auto select-none"
      aria-hidden="true"
    >
      {/* Accent burst lines */}
      <line x1="108" y1="22" x2="117" y2="15" stroke="#F43F5E" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="115" y1="31" x2="127" y2="30" stroke="#F43F5E" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="87" y1="15" x2="89" y2="7" stroke="#F43F5E" strokeWidth="2.2" strokeLinecap="round" />
      {/* Card outline */}
      <rect
        x="34"
        y="26"
        width="68"
        height="48"
        rx="7"
        fill="#FFF5F5"
        stroke="#E11D48"
        strokeWidth="2"
        strokeOpacity="0.65"
      />
      <rect x="42" y="36" width="38" height="6" rx="3" fill="#FDA4AF" opacity="0.7" />
      <rect x="42" y="48" width="24" height="5" rx="2.5" fill="#FECDD3" />
      <rect x="42" y="58" width="30" height="5" rx="2.5" fill="#FECDD3" />
      {/* Overlapping Pink Clock */}
      <circle
        cx="96"
        cy="66"
        r="19"
        fill="#FFE4E6"
        stroke="#E11D48"
        strokeWidth="2.2"
      />
      <polyline
        points="96,55 96,67 104,71"
        fill="none"
        stroke="#9F1239"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface AdminSubSectionViewProps {
  section: Exclude<AdminSectionId, "dashboard">;
  directoryStartups: AdminStartupItem[];
  startupsLoading?: boolean;
  startupsError?: string | null;
  onRefreshStartups?: () => void;
  selectedStartup: AdminStartupItem | null;
  activities: AdminActivityLogItem[];
  notifications: AdminNotificationItem[];
  onViewStartup: (startup: AdminStartupItem) => void;
  onClearSelectedStartup: () => void;
  onUpdateStartup: (updated: AdminStartupItem) => void;
  onToggleDirectoryStatus: (id: string) => void;
  onDeleteStartup?: (id: string) => void;
  onExportCsv: (rows: AdminStartupItem[]) => void;
  onNavigateSection: (
    section:
      | "all-startups"
      | "social-management"
      | "content-campaigns"
      | "analytics"
  ) => void;
  onMarkNotificationRead: (id: string) => void;
  onMarkAllNotificationsRead: () => void;
  onShowToast: (msg: string) => void;
}

/**
 * Renders interactive secondary sections selected from the Admin Sidebar Navigation.
 */
export function AdminSubSectionView({
  section,
  directoryStartups,
  startupsLoading,
  startupsError,
  onRefreshStartups,
  selectedStartup,
  activities,
  notifications,
  onViewStartup,
  onClearSelectedStartup,
  onUpdateStartup,
  onToggleDirectoryStatus,
  onDeleteStartup,
  onExportCsv,
  onNavigateSection,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onShowToast,
}: AdminSubSectionViewProps) {
  if (section === "all-startups") {
    if (selectedStartup) {
      return (
        <StartupDetailsView
          key={selectedStartup.id}
          startup={selectedStartup}
          onBack={onClearSelectedStartup}
          onUpdateStartup={onUpdateStartup}
          onToggleStatus={onToggleDirectoryStatus}
          onDeleteStartup={onDeleteStartup}
          onNavigateSection={onNavigateSection}
          onShowToast={onShowToast}
        />
      );
    }

    return (
      <StartupManagementSection
        startups={directoryStartups}
        isLoading={startupsLoading}
        errorMessage={startupsError}
        onRefresh={onRefreshStartups}
        onViewStartup={onViewStartup}
        onToggleStartupStatus={onToggleDirectoryStatus}
        onDeleteStartup={onDeleteStartup}
        onExportCsv={onExportCsv}
        onShowToast={onShowToast}
      />
    );
  }

  if (section === "ai-agents") {
    return (
      <AiAgentsUsageSection
        startups={directoryStartups}
        onShowToast={onShowToast}
      />
    );
  }

  if (section === "social-management") {
    return (
      <SocialMediaManagementSection
        startups={directoryStartups}
        onShowToast={onShowToast}
      />
    );
  }

  if (section === "content-campaigns") {
    return (
      <ContentCampaignsSection
        startups={directoryStartups}
        onShowToast={onShowToast}
      />
    );
  }

  if (section === "analytics") {
    return <AnalyticsReportsSection onShowToast={onShowToast} />;
  }

  if (section === "notifications") {
    return (
      <NotificationsSection
        notifications={notifications}
        startups={directoryStartups}
        onMarkNotificationRead={onMarkNotificationRead}
        onMarkAllNotificationsRead={onMarkAllNotificationsRead}
        onNavigateSection={onNavigateSection}
        onViewStartup={onViewStartup}
        onShowToast={onShowToast}
      />
    );
  }

  if (section === "activity-logs") {
    return (
      <ActivityLogsSection
        liveActivities={activities}
        onShowToast={onShowToast}
      />
    );
  }

  return (
    <AdminSettingsSection
      onNavigateSection={onNavigateSection}
      onShowToast={onShowToast}
    />
  );
}

export type { AdminStartupItem };
export { Share2 };
