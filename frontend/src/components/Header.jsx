export default function Header() {
  return (
    <header className="bg-slate-950 text-white border-b border-slate-800">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <div
            className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="w-5 h-5 text-blue-400"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <path d="M9 12l2 2 4-4" />
            </svg>
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              PhishNet
            </h1>
            <p className="text-xs sm:text-sm text-slate-300">
              Explainable rule and ML based phishing analysis prototype
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-2 self-start sm:self-auto px-3 py-1.5 rounded-full bg-slate-900 border border-slate-700 text-xs text-slate-200">
          <span
            className="w-2 h-2 rounded-full bg-emerald-400"
            aria-hidden="true"
          />
          <span>Static Sandbox • No Links Executed</span>
        </div>
      </div>
    </header>
  );
}
