export const API_BASE = import.meta.env.VITE_API_BASE || "http://127.0.0.1:8000";

export const PHISHING_SAMPLE = `From: Security Team <alerts@bank-support.com>
Reply-To: verify-helpdesk@secure-login-check.xyz
Return-Path: <bounce@mailer-route-99.net>
Subject: URGENT: Unusual login detected - verify your account within 24 hours

Hello User,

We noticed unusual activity on your account. Please verify your password immediately at http://192.168.10.25/login or use http://bit.ly/3xFakeLink before your account is suspended.

Thanks,
Security Team`;

export const SAFE_SAMPLE = `From: Rohan Kulkarni <rohan.kulkarni@acmecorp.in>
Reply-To: Rohan Kulkarni <rohan.kulkarni@acmecorp.in>
Return-Path: <rohan.kulkarni@acmecorp.in>
Subject: Project sync notes and tomorrow's lab schedule

Hi Aary,

Sharing the quick notes from today's project discussion. Please review the module outline before our session tomorrow at 11:00 AM and let me know if any updates are needed.

You can check the shared folder on the team portal: https://portal.acmecorp.in/docs/project-notes

Best,
Rohan`;

export const RISK_STYLES = {
  Low: {
    badge: "bg-emerald-950/60 text-emerald-300 border-emerald-500/60",
    dot: "bg-emerald-400",
    stroke: "#10b981",
    text: "text-emerald-300",
    banner: "bg-emerald-950/40 border-emerald-500/50 text-emerald-100",
    bar: "bg-emerald-500",
    summary: "Few or no phishing indicators were detected in this message.",
    action: "Still stay cautious with unexpected attachments or requests for sensitive information.",
  },
  Medium: {
    badge: "bg-yellow-950/60 text-yellow-300 border-yellow-400/60",
    dot: "bg-yellow-400",
    stroke: "#eab308",
    text: "text-yellow-300",
    banner: "bg-yellow-950/40 border-yellow-400/50 text-yellow-100",
    bar: "bg-yellow-400",
    summary: "Some suspicious signals appeared in this email.",
    action: "Double-check the sender through a trusted channel before clicking any links or replying.",
  },
  High: {
    badge: "bg-orange-950/60 text-orange-300 border-orange-500/70",
    dot: "bg-orange-500",
    stroke: "#f97316",
    text: "text-orange-300",
    banner: "bg-orange-950/45 border-orange-500/55 text-orange-100",
    bar: "bg-orange-500",
    summary: "Strong phishing indicators were detected.",
    action: "Do not click links, open attachments, or share passwords or payment details.",
  },
  Critical: {
    badge: "bg-red-950/70 text-red-300 border-red-500/70",
    dot: "bg-red-500",
    stroke: "#ef4444",
    text: "text-red-300",
    banner: "bg-red-950/50 border-red-500/60 text-red-100",
    bar: "bg-red-500",
    summary: "Severe phishing indicators were detected.",
    action: "Treat this email as unsafe. Do not interact with it, and verify directly with the organization if needed.",
  },
};

export const AUTH_BADGE_COLORS = {
  pass: "bg-emerald-950/60 text-emerald-300 border-emerald-500/60",
  signature_present: "bg-sky-950/60 text-sky-300 border-sky-500/60",
  fail: "bg-red-950/70 text-red-300 border-red-500/70",
  softfail: "bg-orange-950/60 text-orange-300 border-orange-500/70",
  neutral: "bg-yellow-950/60 text-yellow-300 border-yellow-400/60",
  none: "bg-[#0f0c0b] text-[#f6e9df] border-[#4a382d]",
  not_present: "bg-[#0f0c0b] text-[#98877b] border-[#4a382d]",
};

export function toFriendlyError(err, fallback = "Something went wrong. Please try again.") {
  const message = String(err?.message || "");
  if (
    err?.name === "TypeError" ||
    /failed to fetch|networkerror|load failed|fetch failed/i.test(message)
  ) {
    return "Cannot reach the analysis server right now. If the server was sleeping, please wait about a minute and try again.";
  }
  return message || fallback;
}

export function prefersReducedMotion() {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function scrollToSection(sectionId, focusTarget = null) {
  const el = document.getElementById(sectionId);
  if (el) {
    el.scrollIntoView({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
      block: "start",
    });
  }
  if (focusTarget) {
    const delay = prefersReducedMotion() ? 0 : 320;
    window.setTimeout(() => {
      focusTarget.focus({ preventScroll: true });
    }, delay);
  }
}
