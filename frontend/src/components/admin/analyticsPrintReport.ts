import type { PlatformId } from "@/components/dashboard/SocialIconBadge";
import type {
  AdminCampaignReportRow,
  AdminPlatformSummaryRow,
} from "./adminData";

export interface PrintTrendCoord {
  x: number;
  y: number;
  dateLabel: string;
  fullDate: string;
  formatted: string;
}

export interface PrintComparisonRow extends AdminPlatformSummaryRow {
  val: number;
  sharePct: string;
  barPct: number;
}

export interface AnalyticsPrintPayload {
  kpis?: {
    totalPosts: number;
    publishedPosts: number;
    publishSuccessRate: number;
    totalReach: number;
    engagementRate: number;
  };
  trendMetricLabel: string;
  trendUnitLabel: string;
  trendMaxY: number;
  trendCoords: PrintTrendCoord[];
  trendLinePath: string;
  trendAreaPath: string;
  highlightIndex: number;
  comparisonMetricLabel: string;
  comparisonRows: PrintComparisonRow[];
  platformSummary: AdminPlatformSummaryRow[];
  campaigns: AdminCampaignReportRow[];
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function platformIconSvg(id: PlatformId): string {
  switch (id) {
    case "instagram":
      return `<span class="plat-icon plat-ig"><svg width="13" height="13" viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="18" height="18" rx="5" stroke="#fff" stroke-width="2.1"/><circle cx="12" cy="12" r="4" stroke="#fff" stroke-width="2.1"/><circle cx="17.2" cy="6.8" r="1.2" fill="#fff"/></svg></span>`;
    case "facebook":
      return `<span class="plat-icon plat-fb"><svg width="13" height="13" viewBox="0 0 24 24" fill="#fff"><path d="M13.5 21v-7.5H16l.5-3h-3V8.7c0-.9.3-1.5 1.6-1.5h1.5V4.5c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 4v2.1H8v3h2.5V21h3z"/></svg></span>`;
    case "linkedin":
      return `<span class="plat-icon plat-li"><svg width="12" height="12" viewBox="0 0 24 24" fill="#fff"><path d="M6.94 8.5H3.56V19.5H6.94V8.5ZM5.25 3.5C4.14 3.5 3.25 4.39 3.25 5.5C3.25 6.6 4.14 7.5 5.25 7.5C6.35 7.5 7.25 6.6 7.25 5.5C7.25 4.39 6.35 3.5 5.25 3.5ZM20.44 13.02C20.44 9.88 18.76 8.22 16.16 8.22C14.37 8.22 13.48 9.2 13.02 9.93V8.5H9.65C9.7 9.48 9.65 19.5 9.65 19.5H13.02V13.36C13.02 13.02 13.05 12.69 13.15 12.45C13.42 11.78 14.03 11.09 15.07 11.09C16.41 11.09 17.06 12.11 17.06 13.6V19.5H20.44V13.02Z"/></svg></span>`;
    case "twitter":
      return `<span class="plat-icon plat-tw"><svg width="12" height="12" viewBox="0 0 24 24" fill="#fff"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg></span>`;
  }
}

function startupAvatarColor(startup: string): string {
  const ch = startup.charAt(0).toUpperCase();
  if (ch === "D") return "#590907";
  if (ch === "N") return "#6E7565";
  if (ch === "H") return "#4B89DC";
  if (ch === "R") return "#8E243B";
  if (ch === "M") return "#3B5998";
  if (ch === "S") return "#7266A3";
  return "#590907";
}

function buildAnalyticsPrintHtml(data: AnalyticsPrintPayload): string {
  const chartW = 600;
  const chartH = 215;
  const padL = 36;
  const padR = 16;
  const padT = 22;
  const padB = 34;
  const plotH = chartH - padT - padB;

  const activeCoord =
    data.trendCoords[data.highlightIndex] ??
    data.trendCoords[data.trendCoords.length - 1];

  const yTicksSvg = [0, 2000, 4000, 6000, 8000, 10000]
    .map((tick) => {
      const y = padT + plotH - (tick / data.trendMaxY) * plotH;
      const label = tick === 0 ? "0K" : `${tick / 1000}K`;
      return `<line x1="${padL}" y1="${y}" x2="${chartW - padR}" y2="${y}" stroke="#F3ECE3" stroke-width="1" />
        <text x="${padL - 8}" y="${y + 3}" text-anchor="end" fill="#8E857D" font-size="9" font-weight="500">${label}</text>`;
    })
    .join("");

  const vGridSvg = data.trendCoords
    .map((c, idx) => {
      const isActive = idx === data.highlightIndex;
      return `<line x1="${c.x}" y1="${padT}" x2="${c.x}" y2="${padT + plotH}" stroke="${isActive ? "#D7C2B2" : "#F7F1E9"}" ${isActive ? 'stroke-dasharray="3 3"' : ""} stroke-width="1" />`;
    })
    .join("");

  const pointsSvg = data.trendCoords
    .map((c, idx) => {
      const isActive = idx === data.highlightIndex;
      return `<circle cx="${c.x}" cy="${c.y}" r="${isActive ? 4.5 : 3}" fill="#FFFFFF" stroke="#6E1312" stroke-width="${isActive ? 2.5 : 1.8}" />
        <text x="${c.x}" y="${chartH - 8}" text-anchor="middle" fill="#8E857D" font-size="9" font-weight="500">${escapeHtml(c.dateLabel)}</text>`;
    })
    .join("");

  const comparisonHtml = data.comparisonRows
    .map(
      (row) => `<div class="comp-row">
        <div class="comp-plat">${platformIconSvg(row.id)}<span>${escapeHtml(row.platform)}</span></div>
        <div class="comp-track"><div class="comp-fill" style="width:${row.barPct}%"></div></div>
        <div class="comp-val"><strong>${row.val.toLocaleString()}</strong> <span class="muted">(${row.sharePct}%)</span></div>
      </div>`
    )
    .join("");

  const summaryRowsHtml = data.platformSummary
    .map(
      (row) => `<tr>
        <td><div class="plat-cell">${platformIconSvg(row.id)}<span>${escapeHtml(row.platform)}</span></div></td>
        <td class="tc">${row.published}</td>
        <td class="tc">${row.views.toLocaleString()}</td>
        <td class="tc">${row.reach.toLocaleString()}</td>
        <td class="tc">${row.impressions.toLocaleString()}</td>
        <td class="tr"><span class="pill-green">${escapeHtml(row.engagementRate)}</span></td>
      </tr>`
    )
    .join("");

  const campaignRowsHtml = data.campaigns
    .map((row) => {
      const badgeClass =
        row.status === "Active"
          ? "pill-green"
          : row.status === "Scheduled"
            ? "pill-amber"
            : "pill-gray";
      const dotColor =
        row.status === "Active"
          ? "#16A34A"
          : row.status === "Scheduled"
            ? "#D97706"
            : "#7D746B";
      return `<tr>
        <td><strong>${escapeHtml(row.campaign)}</strong></td>
        <td><div class="startup-cell"><span class="avatar" style="background:${startupAvatarColor(row.startup)}">${escapeHtml(row.startup.charAt(0).toUpperCase())}</span><span>${escapeHtml(row.startup)}</span></div></td>
        <td><span class="${badgeClass}"><span class="dot" style="background:${dotColor}"></span>${escapeHtml(row.status)}</span></td>
        <td class="tc">${row.posts}</td>
        <td class="tc">${row.published}</td>
        <td class="tc"><strong>${row.reach.toLocaleString()}</strong></td>
        <td class="tr"><span class="pill-green">${escapeHtml(row.engagement)}</span></td>
      </tr>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>DesiQo - Analytics &amp; Reports</title>
<style>
  @page {
    size: A4 portrait;
    margin: 0;
  }
  * {
    box-sizing: border-box;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
  html, body {
    margin: 0;
    padding: 0;
    background: #FFFFFF;
    color: #220709;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    line-height: 1.35;
  }
  .sheet {
    width: 100%;
    padding: 9mm 11mm;
  }
  .page-header {
    margin-bottom: 10px;
  }
  .page-header h1 {
    margin: 0;
    font-size: 20px;
    font-weight: 900;
    color: #220709;
  }
  .page-header p {
    margin: 3px 0 0;
    font-size: 10.5px;
    color: #7D746B;
  }
  .section-title {
    margin: 0 0 6px;
    font-size: 11.5px;
    font-weight: 800;
    color: #590907;
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .kpi-grid {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 8px;
    margin-bottom: 11px;
    break-inside: avoid;
  }
  .kpi-card {
    border: 1px solid #EDE0D0;
    border-radius: 12px;
    padding: 9px 9px;
    display: flex;
    align-items: center;
    gap: 7px;
    background: #FFFFFF;
    min-width: 0;
    overflow: hidden;
  }
  .kpi-badge {
    width: 26px;
    height: 26px;
    border-radius: 999px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .kpi-meta {
    min-width: 0;
    flex: 1;
  }
  .kpi-label {
    font-size: 9.5px;
    font-weight: 600;
    color: #6B655E;
    line-height: 1.15;
  }
  .kpi-value {
    font-size: 15px;
    font-weight: 900;
    color: #4B0807;
    margin-top: 2px;
    white-space: nowrap;
  }
  .charts-grid {
    display: grid;
    grid-template-columns: 1.25fr 1fr;
    gap: 10px;
    margin-bottom: 11px;
    break-inside: avoid;
  }
  .card {
    border: 1px solid #EDE0D0;
    border-radius: 14px;
    padding: 12px 14px;
    background: #FFFFFF;
    margin-bottom: 11px;
    break-inside: avoid;
    overflow: hidden;
  }
  .charts-grid .card {
    margin-bottom: 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .card-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 8px;
  }
  .card-title-row {
    display: flex;
    align-items: flex-start;
    gap: 6px;
    min-width: 0;
  }
  .card-head h2 {
    margin: 0;
    font-size: 12.5px;
    font-weight: 800;
    color: #590907;
    line-height: 1.25;
  }
  .card-head p {
    margin: 2px 0 0;
    font-size: 9.5px;
    color: #7D746B;
    line-height: 1.3;
  }
  .metric-chip {
    border: 1px solid #E5D7C4;
    border-radius: 8px;
    padding: 3px 9px;
    font-size: 9.5px;
    font-weight: 700;
    color: #220709;
    background: #FCF9F4;
    text-transform: capitalize;
    white-space: nowrap;
    flex-shrink: 0;
  }
  .callout-wrap {
    display: flex;
    justify-content: flex-end;
    margin-bottom: 3px;
  }
  .callout {
    border: 1px solid #EDE0D0;
    border-radius: 9px;
    padding: 3px 9px;
    text-align: center;
    background: #FFFFFF;
  }
  .callout strong {
    display: block;
    font-size: 10.5px;
    font-weight: 900;
    color: #4B0807;
  }
  .callout span {
    display: block;
    font-size: 8.5px;
    color: #7D746B;
  }
  .comp-list {
    display: flex;
    flex-direction: column;
    gap: 13px;
    margin: auto 0;
    padding: 6px 0;
  }
  .comp-row {
    display: grid;
    grid-template-columns: 78px minmax(56px, 1fr) 74px;
    align-items: center;
    gap: 8px;
    font-size: 10px;
  }
  .comp-plat {
    display: flex;
    align-items: center;
    gap: 6px;
    font-weight: 700;
    color: #220709;
    min-width: 0;
  }
  .comp-track {
    height: 9px;
    border-radius: 999px;
    background: #F5EBE0;
    overflow: hidden;
  }
  .comp-fill {
    height: 100%;
    border-radius: 999px;
    background: #590907;
  }
  .comp-val {
    text-align: right;
    white-space: nowrap;
    font-size: 9.5px;
  }
  .muted {
    color: #6B655E;
    font-weight: 500;
  }
  .table-wrap {
    border: 1px solid #F1E6D8;
    border-radius: 12px;
    overflow: hidden;
    width: 100%;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 10px;
    table-layout: auto;
  }
  thead tr {
    background: #FDF4F2;
    border-bottom: 1px solid #F3E5DE;
  }
  th {
    padding: 7px 8px;
    text-align: left;
    font-size: 9.5px;
    font-weight: 800;
    color: #590907;
    white-space: nowrap;
  }
  td {
    padding: 7px 8px;
    border-top: 1px solid #F6EEE4;
    color: #220709;
    white-space: nowrap;
  }
  th.tc, td.tc { text-align: center; }
  th.tr, td.tr { text-align: right; }
  .plat-cell, .startup-cell {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-weight: 600;
  }
  .avatar {
    width: 19px;
    height: 19px;
    border-radius: 5px;
    color: #FFFFFF;
    font-size: 9.5px;
    font-weight: 800;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .plat-icon {
    width: 19px;
    height: 19px;
    border-radius: 6px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .plat-ig { background: linear-gradient(135deg, #F58529, #DD2A7B 55%, #8134AF); }
  .plat-fb { background: #1877F2; }
  .plat-li { background: #0A66C2; }
  .plat-tw { background: #111111; }
  .pill-green {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 7px;
    border-radius: 999px;
    background: #DCF5E6;
    color: #15803D;
    font-size: 9.5px;
    font-weight: 700;
  }
  .pill-amber {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 7px;
    border-radius: 999px;
    background: #FEF2C7;
    color: #B45309;
    font-size: 9.5px;
    font-weight: 700;
  }
  .pill-gray {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 7px;
    border-radius: 999px;
    background: #EFEAE2;
    color: #5B534B;
    font-size: 9.5px;
    font-weight: 700;
  }
  .dot {
    width: 5px;
    height: 5px;
    border-radius: 999px;
    display: inline-block;
  }
</style>
</head>
<body>
<div class="sheet">
  <div class="page-header">
    <h1>Analytics &amp; Reports</h1>
    <p>Monitor startup growth, social media performance, content engagement and campaign results.</p>
  </div>

  <div class="section-title">
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#590907" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
    <span>Performance Overview</span>
  </div>
  <div class="kpi-grid">
    <div class="kpi-card">
      <span class="kpi-badge" style="background:#FDEEEF;color:#9E2A3B;">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8"/><line x1="10" y1="12" x2="14" y2="12"/></svg>
      </span>
      <div class="kpi-meta"><div class="kpi-label">Total Posts</div><div class="kpi-value">${data.kpis?.totalPosts ?? 0}</div></div>
    </div>
    <div class="kpi-card">
      <span class="kpi-badge" style="background:#E8F8EE;color:#16A34A;">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/></svg>
      </span>
      <div class="kpi-meta"><div class="kpi-label">Published Posts</div><div class="kpi-value">${data.kpis?.publishedPosts ?? 0}</div></div>
    </div>
    <div class="kpi-card">
      <span class="kpi-badge" style="background:#FEF4D6;color:#D97706;">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="m9 12 2 2 4-4"/></svg>
      </span>
      <div class="kpi-meta"><div class="kpi-label">Publish Success Rate</div><div class="kpi-value">${(data.kpis?.publishSuccessRate ?? 0).toFixed(1)}%</div></div>
    </div>
    <div class="kpi-card">
      <span class="kpi-badge" style="background:#F2ECFE;color:#6D28D9;">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/></svg>
      </span>
      <div class="kpi-meta"><div class="kpi-label">Total Reach</div><div class="kpi-value">${(data.kpis?.totalReach ?? 0).toLocaleString("en-US")}</div></div>
    </div>
    <div class="kpi-card">
      <span class="kpi-badge" style="background:#E8F8EE;color:#16A34A;">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
      </span>
      <div class="kpi-meta"><div class="kpi-label">Engagement Rate</div><div class="kpi-value">${(data.kpis?.engagementRate ?? 0).toFixed(1)}%</div></div>
    </div>
  </div>

  <div class="charts-grid">
    <div class="card">
      <div class="card-head">
        <div class="card-title-row">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#590907" stroke-width="2.2" style="margin-top:2px;flex-shrink:0"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/></svg>
          <div>
            <h2>Content Performance Trend</h2>
            <p>Performance over time for the selected period.</p>
          </div>
        </div>
        <span class="metric-chip">${escapeHtml(data.trendMetricLabel)}</span>
      </div>
      ${
        activeCoord
          ? `<div class="callout-wrap"><div class="callout"><strong>${escapeHtml(activeCoord.formatted)} ${escapeHtml(data.trendUnitLabel)}</strong><span>${escapeHtml(activeCoord.fullDate)}</span></div></div>`
          : ""
      }
      <svg viewBox="0 0 ${chartW} ${chartH}" style="width:100%;height:auto;display:block;">
        <defs>
          <linearGradient id="printGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#7B1818" stop-opacity="0.22" />
            <stop offset="100%" stop-color="#7B1818" stop-opacity="0.01" />
          </linearGradient>
        </defs>
        ${yTicksSvg}
        ${vGridSvg}
        <path d="${data.trendAreaPath}" fill="url(#printGrad)" />
        <path d="${data.trendLinePath}" fill="none" stroke="#6E1312" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
        ${pointsSvg}
      </svg>
    </div>

    <div class="card">
      <div class="card-head">
        <div class="card-title-row">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#590907" stroke-width="2.2" style="margin-top:2px;flex-shrink:0"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
          <div>
            <h2>Platform Performance Comparison</h2>
            <p>Total ${escapeHtml(data.comparisonMetricLabel)} across social media platforms.</p>
          </div>
        </div>
        <span class="metric-chip">${escapeHtml(data.comparisonMetricLabel)}</span>
      </div>
      <div class="comp-list">${comparisonHtml}</div>
    </div>
  </div>

  <div class="card">
    <div class="card-head">
      <div class="card-title-row">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#590907" stroke-width="2.2" style="margin-top:2px;flex-shrink:0"><rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
        <div>
          <h2>Platform Performance Summary</h2>
          <p>Performance metrics by social platform.</p>
        </div>
      </div>
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Platform</th>
            <th class="tc">Published</th>
            <th class="tc">Views</th>
            <th class="tc">Reach</th>
            <th class="tc">Impressions</th>
            <th class="tr">Engagement</th>
          </tr>
        </thead>
        <tbody>${summaryRowsHtml}</tbody>
      </table>
    </div>
  </div>

  <div class="card">
    <div class="card-head">
      <div class="card-title-row">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#590907" stroke-width="2.2" style="margin-top:2px;flex-shrink:0"><path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/></svg>
        <div>
          <h2>Campaign Performance Report</h2>
          <p>Campaign-wise content, publishing and engagement performance.</p>
        </div>
      </div>
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Campaign</th>
            <th>Startup</th>
            <th>Status</th>
            <th class="tc">Posts</th>
            <th class="tc">Published</th>
            <th class="tc">Reach</th>
            <th class="tr">Engagement</th>
          </tr>
        </thead>
        <tbody>${campaignRowsHtml}</tbody>
      </table>
    </div>
  </div>
</div>
</body>
</html>`;
}

/**
 * Renders the full Analytics & Reports view into a clean offscreen iframe and
 * invokes native browser print / Save as PDF without SPA chrome or scroll clipping.
 */
export function printAnalyticsReportPdf(payload: AnalyticsPrintPayload): void {
  if (typeof document === "undefined") return;

  const html = buildAnalyticsPrintHtml(payload);
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.style.opacity = "0";
  iframe.style.pointerEvents = "none";

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    iframe.remove();
  };

  iframe.onload = () => {
    const win = iframe.contentWindow;
    if (!win) {
      cleanup();
      return;
    }
    win.addEventListener("afterprint", cleanup, { once: true });
    window.setTimeout(() => {
      try {
        win.focus();
        win.print();
      } catch {
        window.print();
      }
    }, 100);
    window.setTimeout(cleanup, 60_000);
  };

  iframe.srcdoc = html;
  document.body.appendChild(iframe);
}
