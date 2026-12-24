import { AUTH_BADGE_COLORS, RISK_STYLES } from "../constants";

function RiskGauge({ score, level }) {
  const clamped = Math.max(0, Math.min(100, Number(score) || 0));
  const style = RISK_STYLES[level] || RISK_STYLES.Low;
  const radius = 64;
  const circumference = Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <div className="flex flex-col items-center shrink-0">
      <div className="relative w-44 h-28">
        <svg
          viewBox="0 0 160 92"
          className="w-full h-full overflow-visible"
          role="img"
          aria-label={`Risk score ${clamped} out of 100, ${level} Risk`}
        >
          <path
            d="M 16 80 A 64 64 0 0 1 144 80"
            fill="none"
            stroke="#e2e8f0"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <path
            d="M 16 80 A 64 64 0 0 1 144 80"
            fill="none"
            stroke={style.stroke}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-all duration-500 ease-out"
          />
        </svg>
        <div className="absolute inset-x-0 bottom-1 text-center leading-none">
          <span className="text-4xl font-bold tracking-tight tabular-nums text-slate-900">
            {clamped}
          </span>
          <span className="text-xs font-medium text-slate-400 ml-1">/ 100</span>
        </div>
      </div>
      <span
        className={`mt-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-semibold ${style.badge}`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
        {level} Risk
      </span>
    </div>
  );
}

function groupFindings(findings = []) {
  const groups = [
    { key: "overrides", title: "Risk Overrides", items: [], tone: "border-red-200 bg-red-50/70 text-red-950" },
    { key: "headers", title: "Headers & Sender Domains", items: [], tone: "border-amber-200 bg-amber-50/60 text-amber-950" },
    { key: "urls", title: "URLs & Disguised Links", items: [], tone: "border-orange-200 bg-orange-50/60 text-orange-950" },
    { key: "auth", title: "Authentication Headers", items: [], tone: "border-slate-200 bg-slate-50 text-slate-800" },
    { key: "content", title: "Content & Language", items: [], tone: "border-slate-200 bg-slate-50 text-slate-800" },
    { key: "attachments", title: "Attachments", items: [], tone: "border-rose-200 bg-rose-50/60 text-rose-950" },
    { key: "other", title: "General Assessment", items: [], tone: "border-slate-200 bg-slate-50 text-slate-800" },
  ];

  const byKey = Object.fromEntries(groups.map((g) => [g.key, g]));

  for (const finding of findings) {
    const lower = String(finding).toLowerCase();
    if (lower.includes("risk override")) {
      byKey.overrides.items.push(finding);
    } else if (
      lower.includes("reply-to") ||
      lower.includes("return-path") ||
      lower.includes("from domain") ||
      lower.includes("lookalike sender")
    ) {
      byKey.headers.items.push(finding);
    } else if (
      lower.includes("url") ||
      lower.includes("disguised html link") ||
      lower.includes("punycode") ||
      lower.includes("tld") ||
      lower.includes("subdomain") ||
      lower.includes("shortener") ||
      lower.includes("lookalike link") ||
      lower.includes("brand impersonation")
    ) {
      byKey.urls.items.push(finding);
    } else if (lower.includes("spf") || lower.includes("dkim") || lower.includes("dmarc")) {
      byKey.auth.items.push(finding);
    } else if (lower.includes("urgency") || lower.includes("credential") || lower.includes("keyword")) {
      byKey.content.items.push(finding);
    } else if (lower.includes("attachment") || lower.includes("mime") || lower.includes("extension")) {
      byKey.attachments.items.push(finding);
    } else {
      byKey.other.items.push(finding);
    }
  }

  return groups.filter((g) => g.items.length > 0);
}

export function ResultSkeleton() {
  return (
    <section
      id="results"
      aria-label="Analyzing email"
      aria-busy="true"
      className="scroll-mt-24 space-y-5"
    >
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
        <div className="flex items-center gap-2.5 text-sm font-medium text-slate-700 mb-5">
          <span
            className="w-4 h-4 border-2 border-slate-300 border-t-slate-900 rounded-full animate-spin"
            aria-hidden="true"
          />
          <span>Analyzing email headers, links, keywords, and ML indicators...</span>
        </div>

        <div className="animate-pulse space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2.5 flex-1">
              <div className="h-3 w-28 bg-slate-200 rounded" />
              <div className="h-6 w-3/4 bg-slate-200 rounded" />
              <div className="h-12 w-full bg-slate-100 rounded-lg" />
            </div>
            <div className="w-40 h-24 rounded-full bg-slate-100 shrink-0 mx-auto md:mx-0" />
          </div>
          <div className="grid sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100">
            <div className="h-8 bg-slate-100 rounded-lg" />
            <div className="h-8 bg-slate-100 rounded-lg" />
          </div>
        </div>
        <p className="text-xs text-slate-500 mt-4">
          If the backend server was sleeping, this first request may take about a minute.
        </p>
      </div>
    </section>
  );
}

export default function ResultCard({
  result,
  onDownloadReport,
  onAnalyzeAnother,
}) {
  const style = RISK_STYLES[result.overall_risk_level] || RISK_STYLES.Low;
  const mlPercent = Math.round((Number(result.ml_phishing_probability) || 0) * 100);
  const ruleScore = Math.max(0, Math.min(100, Number(result.rule_analysis?.rule_score) || 0));
  const groupedFindings = groupFindings(result.rule_analysis?.findings || []);

  return (
    <section
      id="results"
      aria-label="Analysis results"
      className="scroll-mt-24 space-y-5"
    >
      {/* Prominent Risk Summary & Gauge */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-3 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="uppercase tracking-wider font-semibold text-slate-500">
                Analysis Report
              </span>
              {result.id ? (
                <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-700 font-mono">
                  Scan #{result.id}
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-600">
                  Guest Scan (Not Saved)
                </span>
              )}
            </div>

            <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-900 break-words">
              {result.subject || "(No Subject)"}
            </h2>

            <div className={`rounded-lg border p-3.5 text-sm ${style.banner}`}>
              <p className="font-semibold">{style.summary}</p>
              <p className="text-xs sm:text-[13px] opacity-90 mt-1">{style.action}</p>
            </div>

            <p className="text-xs text-slate-500">{result.disclaimer}</p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-center gap-4 shrink-0">
            <RiskGauge score={result.combined_risk_score} level={result.overall_risk_level} />
            <div className="flex flex-wrap items-center justify-center gap-2 w-full sm:w-auto">
              {result.id && (
                <button
                  type="button"
                  onClick={() => onDownloadReport(result.id)}
                  className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 active:scale-[0.98] text-white text-xs sm:text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-1"
                >
                  Download Report
                </button>
              )}
              <button
                type="button"
                onClick={onAnalyzeAnother}
                className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 active:scale-[0.98] text-slate-800 text-xs sm:text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-1"
              >
                Analyze Another Email
              </button>
            </div>
          </div>
        </div>

        {/* Rule vs ML Breakdown */}
        <div className="grid sm:grid-cols-2 gap-4 mt-6 pt-5 border-t border-slate-100">
          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-medium text-slate-700">Rule Engine Score (60% weight)</span>
              <span className="font-mono font-semibold tabular-nums text-slate-900">
                {ruleScore} / 100
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${style.bar}`}
                style={{ width: `${ruleScore}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-medium text-slate-700">ML Phishing Estimate (40% weight)</span>
              <span className="font-mono font-semibold tabular-nums text-slate-900">
                {mlPercent}%
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-slate-900 transition-all duration-500"
                style={{ width: `${mlPercent}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        {/* Grouped Findings & Top ML Words */}
        <div className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">Why This Score Was Given</h3>

          {result.ml_top_words?.length > 0 && (
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-xs font-medium text-slate-700 mb-2">
                Top Words Pushing ML Toward Phishing
              </p>
              <div className="flex flex-wrap gap-1.5">
                {result.ml_top_words.map((item, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-1 rounded-md bg-red-50 border border-red-200 text-red-900 text-xs font-mono"
                  >
                    {item.word} <span className="text-red-700">(+{item.weight})</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-3.5">
            {groupedFindings.map((group) => (
              <div key={group.key}>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  {group.title}
                </p>
                <ul className="space-y-1.5 text-[13px] leading-relaxed">
                  {group.items.map((item, idx) => (
                    <li key={idx} className={`px-3 py-2 rounded-lg border ${group.tone}`}>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Headers, URLs, Auth & Attachments */}
        <div className="space-y-5">
          <div className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 mb-2">Extracted Email Headers</h3>
              <dl className="text-xs font-mono bg-slate-50 p-3.5 rounded-lg border border-slate-200 space-y-2.5 break-all">
                <div>
                  <dt className="text-slate-500 font-sans font-medium text-[11px] uppercase tracking-wide">
                    From
                  </dt>
                  <dd className="text-slate-900 mt-0.5">{result.headers?.from || "—"}</dd>
                </div>
                <div>
                  <dt className="text-slate-500 font-sans font-medium text-[11px] uppercase tracking-wide">
                    Reply-To
                  </dt>
                  <dd className="text-slate-900 mt-0.5">{result.headers?.reply_to || "—"}</dd>
                </div>
                <div>
                  <dt className="text-slate-500 font-sans font-medium text-[11px] uppercase tracking-wide">
                    Return-Path
                  </dt>
                  <dd className="text-slate-900 mt-0.5">{result.headers?.return_path || "—"}</dd>
                </div>
              </dl>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-900 mb-2">
                Extracted URLs ({result.urls_found?.length || 0})
              </h3>
              {!result.urls_found || result.urls_found.length === 0 ? (
                <p className="text-sm text-slate-500">No links found in this message.</p>
              ) : (
                <ul className="space-y-1.5 text-xs font-mono">
                  {result.urls_found.map((url, idx) => {
                    const flagged = result.url_analysis?.suspicious_urls?.includes(url);
                    return (
                      <li
                        key={idx}
                        className={`p-2.5 rounded-lg border break-all ${
                          flagged
                            ? "bg-red-50 border-red-200 text-red-950"
                            : "bg-slate-50 border-slate-200 text-slate-800"
                        }`}
                      >
                        {flagged && (
                          <span className="inline-block mr-2 px-1.5 py-0.5 rounded bg-red-600 text-white font-sans text-[10px] font-semibold uppercase tracking-wide">
                            Flagged
                          </span>
                        )}
                        {url}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Authentication Headers &amp; Attachments
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                SPF, DKIM, and DMARC values are read from email headers, not verified.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              {["spf", "dkim", "dmarc"].map((proto) => {
                const status = result.auth_analysis?.[proto] || "not_present";
                return (
                  <div
                    key={proto}
                    className="p-3 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-between"
                  >
                    <span className="font-semibold uppercase text-slate-700">{proto}</span>
                    <span
                      className={`px-2 py-0.5 rounded-md border font-medium ${
                        AUTH_BADGE_COLORS[status] || "bg-slate-100 text-slate-700 border-slate-200"
                      }`}
                    >
                      {status.replace("_", " ")}
                    </span>
                  </div>
                );
              })}
            </div>

            <div>
              <p className="text-xs font-medium text-slate-700 mb-1.5">
                Attachments Detected ({result.attachments_found?.length || 0})
              </p>
              {!result.attachments_found || result.attachments_found.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No attachments detected in this message.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2 text-xs font-mono">
                  {result.attachments_found.map((att, idx) => {
                    const name = typeof att === "string" ? att : att?.filename || "attachment";
                    const flagged = result.attachment_analysis?.flagged_attachments?.includes(name);
                    return (
                      <span
                        key={idx}
                        className={`px-2.5 py-1 rounded-md border ${
                          flagged
                            ? "bg-red-50 text-red-900 border-red-200 font-semibold"
                            : "bg-slate-50 text-slate-700 border-slate-200"
                        }`}
                      >
                        {name}
                        {flagged ? " [Flagged]" : ""}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
