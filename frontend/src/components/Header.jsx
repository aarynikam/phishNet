export default function Header({ hasResults, isSignedIn, onNavigate }) {
  const navItems = [
    { id: "analyzer", label: "Analyzer" },
    ...(hasResults ? [{ id: "results", label: "Results" }] : []),
    { id: "history", label: "History" },
    { id: "account", label: isSignedIn ? "Account" : "Sign In" },
  ];

  return (
    <header className="sticky top-0 z-40 bg-slate-950/95 backdrop-blur border-b border-slate-800/90 text-white">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <div className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center justify-between gap-3">
            <a
              href="#analyzer"
              onClick={(e) => {
                e.preventDefault();
                onNavigate("analyzer");
              }}
              className="flex items-center gap-3 group focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded-lg"
            >
              <div
                className="w-9 h-9 rounded-lg bg-slate-900 border border-slate-700 flex items-center justify-center shrink-0 transition group-hover:border-slate-500"
                aria-hidden="true"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  className="w-[18px] h-[18px] text-emerald-400"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  <path d="M9 12l2 2 4-4" />
                </svg>
              </div>
              <div className="min-w-0">
                <h1 className="text-lg font-semibold tracking-tight leading-tight text-white">
                  PhishNet
                </h1>
                <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                  Explainable rule and ML based phishing analysis prototype
                </p>
              </div>
            </a>

            <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900 border border-slate-800 text-[11px] font-medium text-slate-300 shrink-0 ml-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
              Static Sandbox
            </span>
          </div>

          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-1 overflow-x-auto pb-0.5 sm:pb-0 -mx-1 px-1"
          >
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="px-3 py-1.5 rounded-md text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800/80 active:scale-[0.98] transition whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>
      </div>
    </header>
  );
}
