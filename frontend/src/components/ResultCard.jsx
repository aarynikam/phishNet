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
            stroke="#2a211c"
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
          <span className="text-4xl font-bold tracking-tight tabular-nums text-[#f6e9df]">
            {clamped}
          </span>
          <span className="text-xs font-medium text-[#98877b] ml-1">/ 100</span>
        </div>
      </div>
      <span
        className={`mt-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-[4px] border text-xs font-bold ${style.badge}`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
        {level} Risk
      </span>
    </div>
  );
}

function groupFindings(findings = []) {
  const groups = [
    { key: "overrides", title: "Risk Overrides", items: [], tone: "border-red-500/50 bg-red-950/40 text-red-100" },
    { key: "headers", title: "Headers & Sender Domains", items: [], tone: "border-yellow-400/45 bg-yellow-950/35 text-yellow-100" },
    { key: "urls", title: "URLs & Disguised Links", items: [], tone: "border-orange-500/50 bg-orange-950/40 text-orange-100" },
    { key: "auth", title: "Authentication Headers", items: [], tone: "border-[#4a382d] bg-[#0f0c0b] text-[#f6e9df]" },
    { key: "content", title: "Content & Language", items: [], tone: "border-[#4a382d] bg-[#0f0c0b] text-[#f6e9df]" },
    { key: "attachments", title: "Attachments", items: [], tone: "border-red-500/45 bg-red-950/35 text-red-100" },
    { key: "other", title: "General Assessment", items: [], tone: "border-[#4a382d] bg-[#0f0c0b] text-[#f6e9df]" },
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
      className="scroll-mt-28 space-y-5"
    >
      <div className="bg-[#171311] rounded-[4px] border border-[#4a382d] p-5 sm:p-6">
        <div className="flex items-center gap-2.5 text-sm font-medium text-[#f6e9df] mb-5">
          <span
            className="w-4 h-4 border-2 border-[#4a382d] border-t-[#d98a55] rounded-full animate-spin"
            aria-hidden="true"
          />
          <span>Analyzing email headers, links, keywords, and ML indicators...</span>
        </div>

        <div className="animate-pulse space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2.5 flex-1">
              <div className="h-3 w-28 bg-[#2a211c] rounded-[4px]" />
              <div className="h-6 w-3/4 bg-[#2a211c] rounded-[4px]" />
              <div className="h-12 w-full bg-[#0f0c0b] border border-[#4a382d]/60 rounded-[4px]" />
            </div>
            <div className="w-40 h-24 rounded-full bg-[#0f0c0b] border border-[#4a382d]/60 shrink-0 mx-auto md:mx-0" />
          </div>
          <div className="grid sm:grid-cols-2 gap-4 pt-4 border-t border-[#4a382d]/60">
            <div className="h-8 bg-[#0f0c0b] rounded-[4px]" />
            <div className="h-8 bg-[#0f0c0b] rounded-[4px]" />
          </div>
        </div>
        <p className="text-xs text-[#98877b] mt-4">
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
      className="scroll-mt-28 space-y-5"
    >
      {/* Prominent Risk Summary & Gauge */}
      <div className="bg-[#171311] rounded-[4px] border border-[#4a382d] p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-3 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="uppercase tracking-wider font-bold text-[#98877b]">
                Analysis Report
              </span>
              {result.id ? (
                <span className="px-2 py-0.5 rounded-[4px] bg-[#0f0c0b] border border-[#4a382d] text-[#f6e9df] font-mono">
                  Scan #{result.id}
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-[4px] bg-[#0f0c0b] border border-[#4a382d] text-[#98877b]">
                  Guest Scan (Not Saved)
                </span>
              )}
            </div>

            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#f6e9df] break-words">
              {result.subject || "(No Subject)"}
            </h2>

            <div className={`rounded-[4px] border p-3.5 text-sm ${style.banner}`}>
              <p className="font-bold">{style.summary}</p>
              <p className="text-xs sm:text-[13px] opacity-90 mt-1">{style.action}</p>
            </div>

            <p className="text-xs text-[#98877b]">{result.disclaimer}</p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-center gap-4 shrink-0">
            <RiskGauge score={result.combined_risk_score} level={result.overall_risk_level} />
            <div className="flex flex-wrap items-center justify-center gap-2 w-full sm:w-auto">
              {result.id && (
                <button
                  type="button"
                  onClick={() => onDownloadReport(result.id)}
                  className="px-4 py-2 rounded-[4px] bg-[#d98a55] hover:brightness-105 active:scale-[0.98] text-[#1c0d03] text-xs sm:text-sm font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d98a55] focus-visible:ring-offset-2 focus-visible:ring-offset-[#171311]"
                >
                  Download Report
                </button>
              )}
              <button
                type="button"
                onClick={onAnalyzeAnother}
                className="px-4 py-2 rounded-[4px] border border-[#4a382d] bg-[#0f0c0b] hover:border-[#d98a55] active:scale-[0.98] text-[#f6e9df] text-xs sm:text-sm font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d98a55] focus-visible:ring-offset-2 focus-visible:ring-offset-[#171311]"
              >
                Analyze Another Email
              </button>
            </div>
          </div>
        </div>

        {/* Rule vs ML Breakdown */}
        <div className="grid sm:grid-cols-2 gap-4 mt-6 pt-5 border-t border-[#4a382d]/70">
          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-bold text-[#f6e9df]">Rule Engine Score (60% weight)</span>
              <span className="font-mono font-bold tabular-nums text-[#f6e9df]">
                {ruleScore} / 100
              </span>
            </div>
            <div className="h-2 rounded-[4px] bg-[#0f0c0b] border border-[#4a382d]/60 overflow-hidden">
              <div
                className={`h-full transition-all duration-500 ${style.bar}`}
                style={{ width: `${ruleScore}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-bold text-[#f6e9df]">ML Phishing Estimate (40% weight)</span>
              <span className="font-mono font-bold tabular-nums text-[#f6e9df]">
                {mlPercent}%
              </span>
            </div>
            <div className="h-2 rounded-[4px] bg-[#0f0c0b] border border-[#4a382d]/60 overflow-hidden">
              <div
                className="h-full bg-[#d98a55] transition-all duration-500"
                style={{ width: `${mlPercent}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        {/* Grouped Findings & Top ML Words */}
        <div className="bg-[#171311] rounded-[4px] border border-[#4a382d] p-5 sm:p-6 space-y-4">
          <h3 className="text-base font-bold text-[#f6e9df]">Why This Score Was Given</h3>

          {result.ml_top_words?.length > 0 && (
            <div className="p-3.5 rounded-[4px] bg-[#0f0c0b] border border-[#4a382d]">
              <p className="text-xs font-bold text-[#f6e9df] mb-2">
                Top Words Pushing ML Toward Phishing
              </p>
              <div className="flex flex-wrap gap-1.5">
                {result.ml_top_words.map((item, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-1 rounded-[4px] bg-red-950/50 border border-red-500/50 text-red-200 text-xs font-mono"
                  >
                    {item.word} <span className="text-red-300">(+{item.weight})</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-3.5">
            {groupedFindings.map((group) => (
              <div key={group.key}>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#98877b] mb-1.5">
                  {group.title}
                </p>
                <ul className="space-y-1.5 text-[13px] leading-relaxed">
                  {group.items.map((item, idx) => (
                    <li key={idx} className={`px-3 py-2 rounded-[4px] border ${group.tone}`}>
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
          <div className="bg-[#171311] rounded-[4px] border border-[#4a382d] p-5 sm:p-6 space-y-4">
            <div>
              <h3 className="text-base font-bold text-[#f6e9df] mb-2">Extracted Email Headers</h3>
              <dl className="text-xs font-mono bg-[#0f0c0b] p-3.5 rounded-[4px] border border-[#4a382d] space-y-2.5 break-all">
                <div>
                  <dt className="text-[#98877b] font-sans font-bold text-[11px] uppercase tracking-wide">
                    From
                  </dt>
                  <dd className="text-[#f6e9df] mt-0.5">{result.headers?.from || "—"}</dd>
                </div>
                <div>
                  <dt className="text-[#98877b] font-sans font-bold text-[11px] uppercase tracking-wide">
                    Reply-To
                  </dt>
                  <dd className="text-[#f6e9df] mt-0.5">{result.headers?.reply_to || "—"}</dd>
                </div>
                <div>
                  <dt className="text-[#98877b] font-sans font-bold text-[11px] uppercase tracking-wide">
                    Return-Path
                  </dt>
                  <dd className="text-[#f6e9df] mt-0.5">{result.headers?.return_path || "—"}</dd>
                </div>
              </dl>
            </div>

            <div>
              <h3 className="text-base font-bold text-[#f6e9df] mb-2">
                Extracted URLs ({result.urls_found?.length || 0})
              </h3>
              {!result.urls_found || result.urls_found.length === 0 ? (
                <p className="text-sm text-[#98877b]">No links found in this message.</p>
              ) : (
                <ul className="space-y-1.5 text-xs font-mono">
                  {result.urls_found.map((url, idx) => {
                    const flagged = result.url_analysis?.suspicious_urls?.includes(url);
                    return (
                      <li
                        key={idx}
                        className={`p-2.5 rounded-[4px] border break-all ${
                          flagged
                            ? "bg-red-950/45 border-red-500/60 text-red-100"
                            : "bg-[#0f0c0b] border-[#4a382d] text-[#f6e9df]"
                        }`}
                      >
                        {flagged && (
                          <span className="inline-block mr-2 px-1.5 py-0.5 rounded-[4px] bg-red-600 text-white font-sans text-[10px] font-bold uppercase tracking-wide">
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

          <div className="bg-[#171311] rounded-[4px] border border-[#4a382d] p-5 sm:p-6 space-y-4">
            <div>
              <h3 className="text-base font-bold text-[#f6e9df]">
                Authentication Headers &amp; Attachments
              </h3>
              <p className="text-xs text-[#98877b] mt-0.5">
                SPF, DKIM, and DMARC values are read from email headers, not verified.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              {["spf", "dkim", "dmarc"].map((proto) => {
                const status = result.auth_analysis?.[proto] || "not_present";
                return (
                  <div
                    key={proto}
                    className="p-3 rounded-[4px] border border-[#4a382d] bg-[#0f0c0b] flex items-center justify-between"
                  >
                    <span className="font-bold uppercase text-[#f6e9df]">{proto}</span>
                    <span
                      className={`px-2 py-0.5 rounded-[4px] border font-bold ${
                        AUTH_BADGE_COLORS[status] || "bg-[#0f0c0b] text-[#98877b] border-[#4a382d]"
                      }`}
                    >
                      {status.replace("_", " ")}
                    </span>
                  </div>
                );
              })}
            </div>

            <div>
              <p className="text-xs font-bold text-[#f6e9df] mb-1.5">
                Attachments Detected ({result.attachments_found?.length || 0})
              </p>
              {!result.attachments_found || result.attachments_found.length === 0 ? (
                <p className="text-sm text-[#98877b]">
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
                        className={`px-2.5 py-1 rounded-[4px] border ${
                          flagged
                            ? "bg-red-950/50 text-red-200 border-red-500/60 font-bold"
                            : "bg-[#0f0c0b] text-[#f6e9df] border-[#4a382d]"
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
