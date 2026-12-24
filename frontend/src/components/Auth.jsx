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
  onSubmit,
  onLogout,
}) {
  return (
    <section
      aria-label="Account access"
      className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 sm:p-5"
    >
      {currentUser ? (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <div className="flex items-center gap-2.5">
            <span
              className="w-8 h-8 rounded-full bg-slate-900 text-white text-xs font-bold uppercase flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              {currentUser.username.slice(0, 2)}
            </span>
            <div>
              <p className="text-slate-900 font-semibold leading-tight">
                {currentUser.username}
              </p>
              <p className="text-xs text-slate-500">
                Signed in • Scans are saved only under your account
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            Log Out
          </button>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-3" noValidate>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div
              className="inline-flex rounded-lg bg-slate-100 p-1 self-start"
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
                className={`px-3 py-1 rounded-md text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  authMode === "login"
                    ? "bg-slate-900 text-white shadow-sm"
                    : "text-slate-700 hover:text-slate-900"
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
                className={`px-3 py-1 rounded-md text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  authMode === "register"
                    ? "bg-slate-900 text-white shadow-sm"
                    : "text-slate-700 hover:text-slate-900"
                }`}
              >
                Create Account
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Optional: sign in to save scan history, or analyze below as a guest (not saved).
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
                placeholder="Username (min 3 chars)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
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
                placeholder="Password (min 6 chars)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1"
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
    </section>
  );
}
