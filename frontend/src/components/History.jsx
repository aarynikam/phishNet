import { RISK_STYLES } from "../constants";

export default function History({ history, isSignedIn, onSelect, onDownload }) {
  return (
    <section
      id="history"
      aria-label="Recent analysis history"
      className="scroll-mt-24 bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm sm:text-base font-semibold text-slate-900">
            Recent Analysis History
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Personal scan log stored privately under your signed-in account.
          </p>
        </div>
        <span className="text-xs font-medium text-slate-600 bg-slate-100 border border-slate-200/70 px-2.5 py-1 rounded-full tabular-nums shrink-0">
          {history.length} saved
        </span>
      </div>

      {!isSignedIn ? (
        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/60 p-5 text-sm text-slate-600">
          Sign in above to save scans and revisit your personal analysis history. Guest scans are never stored.
        </div>
      ) : history.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/60 p-5 text-sm text-slate-600">
          No saved scans yet. Analyze an email above to store it in your history.
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 -mx-2">
          {history.map((item) => {
            const style = RISK_STYLES[item.overall_risk_level] || RISK_STYLES.Low;
            return (
              <li
                key={item.id}
                className="px-2 py-3 rounded-lg hover:bg-slate-50/90 transition flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-medium text-slate-900 truncate">
                    <span className="font-mono text-xs text-slate-400 mr-1.5">#{item.id}</span>
                    {item.subject}
                  </p>
                  <p className="text-xs text-slate-500 truncate mt-0.5">
                    {item.analyzed_at} &middot; From: {item.sender_from || "—"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium tabular-nums ${style.badge}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
                    {item.overall_risk_level} ({item.combined_risk_score})
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelect(item.id)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 active:scale-[0.98] text-slate-800 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                  >
                    View
                  </button>
                  <button
                    type="button"
                    onClick={() => onDownload(item.id)}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 active:scale-[0.98] text-white text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                  >
                    Report
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
