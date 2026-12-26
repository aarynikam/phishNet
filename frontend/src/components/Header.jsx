export default function Header({ hasResults, isSignedIn, onNavigate }) {
  const navItems = [
    { id: "analyzer", label: "Analyzer" },
    ...(hasResults ? [{ id: "results", label: "Results" }] : []),
    { id: "history", label: "History" },
    { id: "account", label: isSignedIn ? "Account" : "Sign In" },
  ];

  return (
    <div className="sticky top-0 z-40 px-4 sm:px-6 pt-3 sm:pt-4">
      <header className="max-w-6xl mx-auto bg-[#0c0a09]/95 backdrop-blur border border-[#4a382d] rounded-2xl sm:rounded-full text-[#f6e9df] shadow-[0_8px_24px_rgba(0,0,0,0.45)]">
        <div className="px-4 sm:px-6 py-2.5 sm:py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-4">
          <div className="flex items-center justify-between gap-3 min-w-0">
            <a
              href="#analyzer"
              onClick={(e) => {
                e.preventDefault();
                onNavigate("analyzer");
              }}
              className="flex items-center gap-3 group min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d98a55] rounded-[4px]"
            >
              <div
                className="w-9 h-9 rounded-[4px] bg-[#d98a55] text-[#1c0d03] flex items-center justify-center shrink-0 transition group-hover:brightness-105"
                aria-hidden="true"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  className="w-[18px] h-[18px] text-[#1c0d03]"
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
                <h1 className="text-lg font-bold tracking-tight leading-tight text-[#f6e9df]">
                  PhishNet
                </h1>
                <p className="text-[11px] sm:text-xs text-[#98877b] truncate">
                  Explainable rule and ML based phishing analysis prototype
                </p>
              </div>
            </a>

            <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#171311] border border-[#d98a55]/60 text-[11px] font-medium text-[#f6e9df] shrink-0 ml-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#d98a55]" aria-hidden="true" />
              Static analysis only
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
                className="px-3 py-1.5 rounded-[4px] text-xs font-bold text-[#f6e9df]/90 hover:text-[#d98a55] hover:bg-[#171311] active:scale-[0.98] transition whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d98a55]"
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>
      </header>
    </div>
  );
}
