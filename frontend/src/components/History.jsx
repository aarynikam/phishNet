import { RISK_STYLES } from "../constants";

export default function History({ history, isSignedIn, onSelect, onDownload }) {
  return (
    <section
      aria-label="Recent analysis history"
      className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 sm:p-6 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-bold text-slate-900">Recent Analysis History</h3>
        <span className="text-xs font-medium text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full">
          {history.length} saved
        </span>
      </div>

      {!isSignedIn ? (
        <p className="text-sm text-slate-600">
          Sign in above to save scans and revisit your personal analysis history. Guest scans are never stored.
        </p>
      ) : history.length === 0 ? (
        <p className="text-sm text-slate-600">
          No saved scans yet. Analyze an email above to store it in your history.
        </p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {history.map((item) => {
            const style = RISK_STYLES[item.overall_risk_level] || RISK_STYLES.Low;
            return (
              <li
                key={item.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 truncate">
                    #{item.id} — {item.subject}
                  </p>
                  <p className="text-xs text-slate-600 truncate">
                    {item.analyzed_at} • From: {item.sender_from || "—"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <span
                    className={`px-2.5 py-1 rounded-full border text-xs font-semibold ${style.badge}`}
                  >
                    {item.overall_risk_level} ({item.combined_risk_score})
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelect(item.id)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  >
                    View
                  </button>
                  <button
                    type="button"
                    onClick={() => onDownload(item.id)}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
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
