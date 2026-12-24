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
    badge: "bg-emerald-50 text-emerald-800 border-emerald-300",
    stroke: "#059669",
    text: "text-emerald-700",
    bar: "bg-emerald-500",
    summary: "Few or no phishing indicators were detected in this message.",
  },
  Medium: {
    badge: "bg-amber-50 text-amber-800 border-amber-300",
    stroke: "#d97706",
    text: "text-amber-700",
    bar: "bg-amber-500",
    summary: "Some suspicious signals appeared. Verify the sender before taking action.",
  },
  High: {
    badge: "bg-orange-50 text-orange-800 border-orange-300",
    stroke: "#ea580c",
    text: "text-orange-700",
    bar: "bg-orange-500",
    summary: "Strong phishing indicators found. Do not click links or share credentials.",
  },
  Critical: {
    badge: "bg-red-50 text-red-800 border-red-300",
    stroke: "#dc2626",
    text: "text-red-700",
    bar: "bg-red-600",
    summary: "Severe phishing indicators detected. Treat this email as unsafe.",
  },
};

export const AUTH_BADGE_COLORS = {
  pass: "bg-emerald-50 text-emerald-800 border-emerald-300",
  signature_present: "bg-blue-50 text-blue-800 border-blue-300",
  fail: "bg-red-50 text-red-800 border-red-300",
  softfail: "bg-orange-50 text-orange-800 border-orange-300",
  neutral: "bg-amber-50 text-amber-800 border-amber-300",
  none: "bg-slate-100 text-slate-700 border-slate-300",
  not_present: "bg-slate-100 text-slate-600 border-slate-200",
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
