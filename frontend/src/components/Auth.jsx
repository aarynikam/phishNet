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
      className="scroll-mt-24 bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-4 sm:p-5 transition hover:border-slate-300/90"
    >
      {currentUser ? (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-9 h-9 rounded-full bg-slate-900 text-white text-xs font-semibold uppercase flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              {currentUser.username.slice(0, 2)}
            </span>
            <div className="min-w-0">
              <p className="text-slate-900 font-semibold leading-tight truncate">
                {currentUser.username}
              </p>
              <p className="text-xs text-slate-500">
                Signed in &middot; Scans are saved privately to your account
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onViewHistory}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 active:scale-[0.98] text-slate-800 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
            >
              View History
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 active:scale-[0.98] text-slate-700 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
            >
              Log Out
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-3" noValidate>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div
              className="inline-flex rounded-lg bg-slate-100 p-0.5 self-start border border-slate-200/70"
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
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
                  authMode === "login"
                    ? "bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]"
                    : "text-slate-600 hover:text-slate-900"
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
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
                  authMode === "register"
                    ? "bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Create Account
              </button>
            </div>
            <p className="text-xs text-slate-500">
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
                className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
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
                className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 active:scale-[0.98] text-white text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-1"
            >
              {authMode === "register" ? "Sign Up" : "Log In"}
            </button>
          </div>

          {authError && (
            <p
              role="alert"
              className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 font-medium"
            >
              {authError}
            </p>
          )}
        </form>
      )}

      {authSuccess && (
        <p
          role="status"
          className="mt-3 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 font-medium"
        >
          {authSuccess}
        </p>
      )}
    </section>
  );
}
