import { RISK_STYLES } from "../constants";

export default function History({ history, isSignedIn, onSelect, onDownload }) {
  return (
    <section
      id="history"
      aria-label="Recent analysis history"
      className="scroll-mt-28 bg-[#171311] rounded-[4px] border border-[#4a382d] p-5 sm:p-6 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-[#f6e9df]">
            Recent Analysis History
          </h3>
          <p className="text-xs text-[#98877b] mt-0.5">
            Personal scan log stored privately under your signed-in account.
          </p>
        </div>
        <span className="text-xs font-bold text-[#f6e9df] bg-[#0f0c0b] border border-[#4a382d] px-2.5 py-1 rounded-[4px] tabular-nums shrink-0">
          {history.length} saved
        </span>
      </div>

      {!isSignedIn ? (
        <div className="rounded-[4px] border border-dashed border-[#4a382d] bg-[#0f0c0b] p-5 text-sm text-[#98877b]">
          Sign in above to save scans and revisit your personal analysis history. Guest scans are never stored.
        </div>
      ) : history.length === 0 ? (
        <div className="rounded-[4px] border border-dashed border-[#4a382d] bg-[#0f0c0b] p-5 text-sm text-[#98877b]">
          No saved scans yet. Analyze an email above to store it in your history.
        </div>
      ) : (
        <ul className="divide-y divide-[#4a382d]/60 -mx-2">
          {history.map((item) => {
            const style = RISK_STYLES[item.overall_risk_level] || RISK_STYLES.Low;
            return (
              <li
                key={item.id}
                className="px-2 py-3 rounded-[4px] hover:bg-[#1f1916] transition flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-bold text-[#f6e9df] truncate">
                    <span className="font-mono text-xs text-[#98877b] mr-1.5">#{item.id}</span>
                    {item.subject}
                  </p>
                  <p className="text-xs text-[#98877b] truncate mt-0.5">
                    {item.analyzed_at} &middot; From: {item.sender_from || "—"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] border text-xs font-bold tabular-nums ${style.badge}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
                    {item.overall_risk_level} ({item.combined_risk_score})
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelect(item.id)}
                    className="px-3 py-1.5 rounded-[4px] border border-[#4a382d] bg-[#0f0c0b] hover:border-[#d98a55] active:scale-[0.98] text-[#f6e9df] text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d98a55]"
                  >
                    View
                  </button>
                  <button
                    type="button"
                    onClick={() => onDownload(item.id)}
                    className="px-3 py-1.5 rounded-[4px] bg-[#d98a55] hover:brightness-105 active:scale-[0.98] text-[#1c0d03] text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d98a55]"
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
