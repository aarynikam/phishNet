export default function Auth({
  authMode,
  setAuthMode,
  username,
  setUsername,
  password,
  setPassword,
  currentUser,
  authError,
  setAuthError,
  authSuccess,
  onSubmit,
  onLogout,
  onViewHistory,
}) {
  return (
    <section
      id="account"
      aria-label="Account access"
      className="scroll-mt-28 bg-[#171311] rounded-[4px] border border-[#4a382d] p-4 sm:p-5 transition hover:border-[#664e3f]"
    >
      {currentUser ? (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-9 h-9 rounded-[4px] bg-[#d98a55] text-[#1c0d03] text-xs font-bold uppercase flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              {currentUser.username.slice(0, 2)}
            </span>
            <div className="min-w-0">
              <p className="text-[#f6e9df] font-bold leading-tight truncate">
                {currentUser.username}
              </p>
              <p className="text-xs text-[#98877b]">
                Signed in &middot; Scans are saved privately to your account
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onViewHistory}
              className="px-3 py-1.5 rounded-[4px] border border-[#4a382d] bg-[#0f0c0b] hover:border-[#d98a55] active:scale-[0.98] text-[#f6e9df] text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d98a55]"
            >
              View History
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="px-3 py-1.5 rounded-[4px] border border-[#4a382d] bg-transparent hover:bg-[#0f0c0b] active:scale-[0.98] text-[#98877b] hover:text-[#f6e9df] text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d98a55]"
            >
              Log Out
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-3" noValidate>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div
              className="inline-flex rounded-[4px] bg-[#0f0c0b] p-0.5 self-start border border-[#4a382d]"
              role="group"
              aria-label="Authentication mode"
            >
              <button
                type="button"
                aria-pressed={authMode === "login"}
                onClick={() => {
                  setAuthMode("login");
                  setAuthError("");
                }}
                className={`px-3 py-1.5 rounded-[4px] text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d98a55] ${
                  authMode === "login"
                    ? "bg-[#d98a55] text-[#1c0d03]"
                    : "text-[#f6e9df] hover:text-[#d98a55]"
                }`}
              >
                Log In
              </button>
              <button
                type="button"
                aria-pressed={authMode === "register"}
                onClick={() => {
                  setAuthMode("register");
                  setAuthError("");
                }}
                className={`px-3 py-1.5 rounded-[4px] text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d98a55] ${
                  authMode === "register"
                    ? "bg-[#d98a55] text-[#1c0d03]"
                    : "text-[#f6e9df] hover:text-[#d98a55]"
                }`}
              >
                Create Account
              </button>
            </div>
            <p className="text-xs text-[#98877b]">
              Optional &middot; Sign in to save scan history, or analyze directly as a guest.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2.5">
            <div>
              <label htmlFor="auth-username" className="sr-only">
                Username
              </label>
              <input
                id="auth-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username (min 3 characters)"
                className="w-full rounded-[4px] border border-[#4a382d] bg-[#0f0c0b] px-3 py-2 text-sm text-[#f6e9df] placeholder:text-[#98877b] transition focus:outline-none focus:ring-1 focus:ring-[#d98a55] focus:border-[#d98a55]"
              />
            </div>
            <div>
              <label htmlFor="auth-password" className="sr-only">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                autoComplete={authMode === "register" ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min 6 characters)"
                className="w-full rounded-[4px] border border-[#4a382d] bg-[#0f0c0b] px-3 py-2 text-sm text-[#f6e9df] placeholder:text-[#98877b] transition focus:outline-none focus:ring-1 focus:ring-[#d98a55] focus:border-[#d98a55]"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2 rounded-[4px] bg-[#d98a55] hover:brightness-105 active:scale-[0.98] text-[#1c0d03] text-sm font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d98a55] focus-visible:ring-offset-2 focus-visible:ring-offset-[#171311]"
            >
              {authMode === "register" ? "Sign Up" : "Log In"}
            </button>
          </div>

          {authError && (
            <p
              role="alert"
              className="text-xs text-red-200 bg-red-950/50 border border-red-500/60 rounded-[4px] px-3 py-2 font-medium"
            >
              {authError}
            </p>
          )}
        </form>
      )}

      {authSuccess && (
        <p
          role="status"
          className="mt-3 text-xs text-emerald-200 bg-emerald-950/45 border border-emerald-500/60 rounded-[4px] px-3 py-2 font-medium"
        >
          {authSuccess}
        </p>
      )}
    </section>
  );
}
