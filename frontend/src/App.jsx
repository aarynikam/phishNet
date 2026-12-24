import { useEffect, useState } from "react";

const API_BASE = import.meta.env.VITE_API_BASE || "http://127.0.0.1:8000";

const PHISHING_SAMPLE = `From: Security Team <alerts@bank-support.com>
Reply-To: verify-helpdesk@secure-login-check.xyz
Return-Path: <bounce@mailer-route-99.net>
Subject: URGENT: Unusual login detected - verify your account within 24 hours

Hello User,

We noticed unusual activity on your account. Please verify your password immediately at http://192.168.10.25/login or use http://bit.ly/3xFakeLink before your account is suspended.

Thanks,
Security Team`;

const SAFE_SAMPLE = `From: Rohan Kulkarni <rohan.kulkarni@acmecorp.in>
Reply-To: Rohan Kulkarni <rohan.kulkarni@acmecorp.in>
Return-Path: <rohan.kulkarni@acmecorp.in>
Subject: Project sync notes and tomorrow's lab schedule

Hi Aary,

Sharing the quick notes from today's project discussion. Please review the module outline before our session tomorrow at 11:00 AM and let me know if any updates are needed.

You can check the shared folder on the team portal: https://portal.acmecorp.in/docs/project-notes

Best,
Rohan`;

const RISK_COLORS = {
  Low: "bg-emerald-100 text-emerald-800 border-emerald-300",
  Medium: "bg-amber-100 text-amber-800 border-amber-300",
  High: "bg-orange-100 text-orange-800 border-orange-300",
  Critical: "bg-red-100 text-red-800 border-red-300",
};

const AUTH_BADGE_COLORS = {
  pass: "bg-emerald-100 text-emerald-800 border-emerald-300",
  signature_present: "bg-blue-100 text-blue-800 border-blue-300",
  fail: "bg-red-100 text-red-800 border-red-300",
  softfail: "bg-orange-100 text-orange-800 border-orange-300",
  neutral: "bg-amber-100 text-amber-800 border-amber-300",
  none: "bg-slate-100 text-slate-700 border-slate-300",
  not_present: "bg-slate-100 text-slate-600 border-slate-200",
};

export default function App() {
  const [mode, setMode] = useState("text");
  const [rawEmail, setRawEmail] = useState("");
  const [emlFile, setEmlFile] = useState(null);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Auth state
  const [authMode, setAuthMode] = useState("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [authToken, setAuthToken] = useState(() => localStorage.getItem("phishnet_token") || "");
  const [currentUser, setCurrentUser] = useState(() => {
    const saved = localStorage.getItem("phishnet_user");
    return saved ? JSON.parse(saved) : null;
  });
  const [authError, setAuthError] = useState("");

  const authHeaders = authToken ? { "X-Auth-Token": authToken } : {};

  const handleSessionExpired = (message = "Your session has expired or is invalid. Please sign in again.") => {
    setAuthToken("");
    setCurrentUser(null);
    setHistory([]);
    setResult(null);
    localStorage.removeItem("phishnet_token");
    localStorage.removeItem("phishnet_user");
    setAuthError(message);
  };

  const fetchHistory = async (tokenOverride) => {
    const activeToken = tokenOverride !== undefined ? tokenOverride : authToken;
    if (!activeToken) {
      setHistory([]);
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/api/history`, {
        headers: { "X-Auth-Token": activeToken },
      });
      if (res.status === 401) {
        handleSessionExpired();
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setHistory(data.items || []);
      }
    } catch {
      // Ignore history load errors if backend isn't reachable yet
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [authToken]);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError("");
    const endpoint = authMode === "register" ? "/api/auth/register" : "/api/auth/login";
    try {
      const res = await fetch(`${API_BASE}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || "Authentication failed.");
      }
      setAuthToken(data.token);
      setCurrentUser(data.user);
      localStorage.setItem("phishnet_token", data.token);
      localStorage.setItem("phishnet_user", JSON.stringify(data.user));
      setPassword("");
      setResult(null);
      await fetchHistory(data.token);
    } catch (err) {
      setAuthError(err.message || "Authentication error.");
    }
  };

  const handleLogout = async () => {
    if (authToken) {
      try {
        await fetch(`${API_BASE}/api/auth/logout`, {
          method: "POST",
          headers: { "X-Auth-Token": authToken },
        });
      } catch {
        // Ignore network errors during local logout
      }
    }
    setAuthToken("");
    setCurrentUser(null);
    setResult(null);
    localStorage.removeItem("phishnet_token");
    localStorage.removeItem("phishnet_user");
    fetchHistory("");
  };

  const handleAnalyze = async (e) => {
    e.preventDefault();
    setError("");
    setResult(null);
    setLoading(true);

    try {
      let response;
      if (mode === "text") {
        if (!rawEmail.trim()) {
          throw new Error("Please paste an email or click a sample button first.");
        }
        response = await fetch(`${API_BASE}/api/analyze/text`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...authHeaders,
          },
          body: JSON.stringify({ raw_email: rawEmail }),
        });
      } else {
        if (!emlFile) {
          throw new Error("Please select an .eml file to analyze.");
        }
        const formData = new FormData();
        formData.append("file", emlFile);
        response = await fetch(`${API_BASE}/api/analyze/eml`, {
          method: "POST",
          headers: authHeaders,
          body: formData,
        });
      }

      if (response.status === 401 && authToken) {
        handleSessionExpired();
        throw new Error("Your session has expired or is invalid. Please sign in again.");
      }

      if (!response.ok) {
  let message = "Backend returned an error. Make sure FastAPI is running on port 8000.";
  try {
    const errData = await response.json();
    if (errData?.detail) {
      message = response.status === 413 ? `Upload rejected (413): ${errData.detail}` : errData.detail;
    }
  } catch {
    // Keep fallback message if response isn't JSON
  }
  throw new Error(message);
}

      const data = await response.json();
      setResult(data);
      await fetchHistory();
    } catch (err) {
      setError(err.message || "Something went wrong while analyzing the email.");
    } finally {
      setLoading(false);
    }
  };

  const handleSelectHistory = async (scanId) => {
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/history/${scanId}`, {
        headers: authHeaders,
      });
      if (res.status === 401) {
        handleSessionExpired();
        setError("Your session has expired or is invalid. Please sign in again.");
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setResult(data);
      }
    } catch {
      setError("Could not load saved scan details.");
    }
  };

  const handleDownloadReport = async (scanId) => {
    if (!scanId) return;
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/reports/${scanId}`, {
        headers: authHeaders,
      });
      if (res.status === 401) {
        handleSessionExpired();
        setError("Your session has expired or is invalid. Please sign in again.");
        return;
      }
      if (!res.ok) {
        throw new Error("Could not download report.");
      }
      const text = await res.text();
      const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `phishnet_report_${scanId}.txt`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message || "Could not download report.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <header className="bg-slate-900 text-white py-5 px-6 shadow">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">PhishNet</h1>
            <p className="text-sm text-slate-300">
              AI-Powered Phishing &amp; Email Threat Intelligence Platform
            </p>
          </div>
          <span className="text-xs bg-slate-800 border border-slate-700 px-3 py-1 rounded-full text-slate-300 self-start sm:self-auto">
            Defensive Analysis Sandbox
          </span>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-6 space-y-6">
        <section className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
          {currentUser ? (
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <div>
                <span className="text-slate-500">Signed in as </span>
                <strong className="text-slate-900">{currentUser.username}</strong>
                <span className="text-xs text-slate-500 ml-2">
                  (Your scans are saved under your account)
                </span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="px-3.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
              >
                Log Out
              </button>
            </div>
          ) : (
            <form onSubmit={handleAuthSubmit} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode("login");
                      setAuthError("");
                    }}
                    className={`px-3 py-1 rounded font-semibold ${
                      authMode === "login"
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    Log In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode("register");
                      setAuthError("");
                    }}
                    className={`px-3 py-1 rounded font-semibold ${
                      authMode === "register"
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    Create Account
                  </button>
                </div>
                <span className="text-xs text-slate-500">
                  Optional: sign in to keep personal scan history, or analyze as guest
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Username (min 3 chars)"
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password (min 6 chars)"
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
                >
                  {authMode === "register" ? "Sign Up" : "Log In"}
                </button>
              </div>

              {authError && <p className="text-xs text-red-600 font-medium">{authError}</p>}
            </form>
          )}
        </section>

        <section className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMode("text")}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                  mode === "text"
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                Paste Email Content
              </button>
              <button
                type="button"
                onClick={() => setMode("file")}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                  mode === "file"
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                Upload .eml File
              </button>
            </div>

            {mode === "text" && (
              <div className="flex gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setRawEmail(PHISHING_SAMPLE)}
                  className="px-3 py-1.5 rounded border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 font-medium"
                >
                  Load Phishing Sample
                </button>
                <button
                  type="button"
                  onClick={() => setRawEmail(SAFE_SAMPLE)}
                  className="px-3 py-1.5 rounded border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-medium"
                >
                  Load Safe Sample
                </button>
              </div>
            )}
          </div>

          <form onSubmit={handleAnalyze} className="space-y-4">
            {mode === "text" ? (
              <textarea
                rows={9}
                value={rawEmail}
                onChange={(e) => setRawEmail(e.target.value)}
                placeholder="Paste raw email text (including From, Reply-To, Subject, and message body)..."
                className="w-full rounded-lg border border-slate-300 p-3 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            ) : (
              <div className="border-2 border-dashed border-slate-300 rounded-lg p-8 text-center">
                <input
                  type="file"
                  accept=".eml"
                  onChange={(e) => setEmlFile(e.target.files?.[0] || null)}
                  className="text-sm text-slate-600"
                />
                <p className="text-xs text-slate-500 mt-2">
                  Files are parsed safely as untrusted text without opening attachments or visiting links.
                </p>
              </div>
            )}

            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold px-6 py-2.5 rounded-lg shadow-sm transition"
            >
              {loading ? "Analyzing Email..." : "Analyze Email"}
            </button>
          </form>
        </section>

        {result && (
          <section className="space-y-6">
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold">
                  Subject Analyzed {result.id ? `(Scan #${result.id})` : ""}
                </p>
                <h2 className="text-lg font-bold text-slate-900 mt-0.5">{result.subject}</h2>
                <p className="text-xs text-slate-500 mt-2">{result.disclaimer}</p>
              </div>

              <div className="flex flex-wrap items-center gap-4 shrink-0">
                <div className="text-right">
                  <p className="text-xs text-slate-500">Combined Risk Score</p>
                  <p className="text-3xl font-extrabold text-slate-900">
                    {result.combined_risk_score}
                    <span className="text-base font-normal text-slate-400"> / 100</span>
                  </p>
                </div>
                <span
                  className={`px-4 py-2 rounded-lg border text-sm font-bold ${
                    RISK_COLORS[result.overall_risk_level] || "bg-slate-100"
                  }`}
                >
                  {result.overall_risk_level} Risk
                </span>
                {result.id && (
                  <button
                    type="button"
                    onClick={() => handleDownloadReport(result.id)}
                    className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium transition"
                  >
                    Download Report
                  </button>
                )}
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-3">
                <h3 className="font-bold text-slate-900">Why This Score Was Given</h3>
                <div className="flex gap-4 text-sm bg-slate-50 p-3 rounded-lg border border-slate-200">
                  <div>
                    <span className="text-slate-500">Rule Score: </span>
                    <strong>{result.rule_analysis.rule_score} / 100</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">AI Model Estimate: </span>
                    <strong>{Math.round(result.ml_phishing_probability * 100)}%</strong>
                  </div>
                </div>
                {result.ml_top_words?.length > 0 && (
                  <div className="text-xs bg-slate-50 p-3 rounded-lg border border-slate-200">
                    <p className="font-semibold text-slate-700 mb-1.5">
                      Top Words Pushing ML Toward Phishing:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {result.ml_top_words.map((item, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-800 font-mono"
                        >
                          {item.word} (+{item.weight})
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                <ul className="space-y-2 text-sm">
                  {result.rule_analysis.findings.map((item, idx) => (
                    <li
                      key={idx}
                      className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-700"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-4">
                <div>
                  <h3 className="font-bold text-slate-900 mb-2">Extracted Email Headers</h3>
                  <div className="text-xs font-mono bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1.5 break-all">
                    <div>
                      <span className="text-slate-500">From:</span> {result.headers.from || "—"}
                    </div>
                    <div>
                      <span className="text-slate-500">Reply-To:</span>{" "}
                      {result.headers.reply_to || "—"}
                    </div>
                    <div>
                      <span className="text-slate-500">Return-Path:</span>{" "}
                      {result.headers.return_path || "—"}
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="font-bold text-slate-900 mb-2">
                    Extracted URLs ({result.urls_found.length})
                  </h3>
                  {result.urls_found.length === 0 ? (
                    <p className="text-sm text-slate-500">No links found in this message.</p>
                  ) : (
                    <ul className="space-y-1.5 text-xs font-mono">
                      {result.urls_found.map((url, idx) => (
                        <li
                          key={idx}
                          className="p-2 rounded bg-amber-50 border border-amber-200 text-amber-900 break-all"
                        >
                          {url}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-4">
              <h3 className="font-bold text-slate-900">
                Email Authentication &amp; Attachments (Safe Metadata Only)
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                {["spf", "dkim", "dmarc"].map((proto) => {
                  const status = result.auth_analysis?.[proto] || "not_present";
                  return (
                    <div
                      key={proto}
                      className="p-3 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-between"
                    >
                      <span className="font-semibold uppercase text-slate-700">{proto}</span>
                      <span
                        className={`px-2.5 py-0.5 rounded border font-semibold ${
                          AUTH_BADGE_COLORS[status] || "bg-slate-100 text-slate-700 border-slate-200"
                        }`}
                      >
                        {status.replace("_", " ")}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="pt-1">
                <p className="text-xs font-semibold text-slate-700 mb-1.5">
                  Attachments Detected ({result.attachments_found?.length || 0})
                </p>
                {!result.attachments_found || result.attachments_found.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    No attachments detected in this message.
                  </p>
                ) : (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-2 text-xs font-mono">
                      {result.attachments_found.map((att, idx) => {
                        const name = typeof att === "string" ? att : att?.filename || "attachment";
                        const flagged = result.attachment_analysis?.flagged_attachments?.includes(name);
                        return (
                          <span
                            key={idx}
                            className={`px-2.5 py-1 rounded border ${
                              flagged
                                ? "bg-red-50 text-red-800 border-red-300 font-semibold"
                                : "bg-slate-50 text-slate-700 border-slate-200"
                            }`}
                          >
                            {name}
                            {flagged ? " [Flagged]" : ""}
                          </span>
                        );
                      })}
                    </div>
                    {result.attachment_analysis?.findings?.length > 0 && (
                      <ul className="space-y-1 text-xs text-red-700">
                        {result.attachment_analysis.findings.map((note, idx) => (
                          <li key={idx} className="bg-red-50 border border-red-200 rounded p-2">
                            {note}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        <section className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900">Recent Analysis History</h3>
            <span className="text-xs text-slate-500">{history.length} saved scans</span>
          </div>

          {history.length === 0 ? (
            <p className="text-sm text-slate-500">
              No saved scans yet. Analyze an email above to store it in history.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {history.map((item) => (
                <div
                  key={item.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm"
                >
                  <div>
                    <p className="font-semibold text-slate-900">
                      #{item.id} — {item.subject}
                    </p>
                    <p className="text-xs text-slate-500">
                      {item.analyzed_at} • From: {item.sender_from || "—"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2.5 py-1 rounded border text-xs font-semibold ${
                        RISK_COLORS[item.overall_risk_level] || "bg-slate-100"
                      }`}
                    >
                      {item.overall_risk_level} ({item.combined_risk_score})
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSelectHistory(item.id)}
                      className="px-3 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium"
                    >
                      View
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadReport(item.id)}
                      className="px-3 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium"
                    >
                      Report
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}