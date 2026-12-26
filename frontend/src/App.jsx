import { useCallback, useEffect, useRef, useState } from "react";
import Auth from "./components/Auth";
import EmailInput from "./components/EmailInput";
import Header from "./components/Header";
import History from "./components/History";
import ResultCard, { ResultSkeleton } from "./components/ResultCard";
import { API_BASE, scrollToSection, toFriendlyError } from "./constants";

export default function App() {
  const [mode, setMode] = useState("text");
  const [rawEmail, setRawEmail] = useState("");
  const [emlFile, setEmlFile] = useState(null);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Auth state
  const [authMode, setAuthMode] = useState("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [authToken, setAuthToken] = useState(() => localStorage.getItem("phishnet_token") || "");
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem("phishnet_user");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [authError, setAuthError] = useState("");
  const [authSuccess, setAuthSuccess] = useState("");

  const textareaRef = useRef(null);
  const dropZoneRef = useRef(null);

  const authHeaders = authToken ? { "X-Auth-Token": authToken } : {};

  const handleSessionExpired = useCallback(
    (message = "Your session has expired or is invalid. Please sign in again.") => {
      setAuthToken("");
      setCurrentUser(null);
      setHistory([]);
      setResult(null);
      setAuthSuccess("");
      localStorage.removeItem("phishnet_token");
      localStorage.removeItem("phishnet_user");
      setAuthError(message);
    },
    []
  );

  const fetchHistory = useCallback(
    async (tokenOverride) => {
      const activeToken = tokenOverride !== undefined ? tokenOverride : authToken;
      if (!activeToken) {
        setHistory([]);
        return;
      }
      try {
        const res = await fetch(`${API_BASE}/api/history`, {
          headers: { "X-Auth-Token": activeToken },
        });
        if (res.status === 401) {
          handleSessionExpired();
          return;
        }
        if (res.ok) {
          const data = await res.json();
          setHistory(data.items || []);
        }
      } catch {
        // Silently skip background history fetch when backend is still waking up
      }
    },
    [authToken, handleSessionExpired]
  );

  useEffect(() => {
    if (!authToken) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/history`, {
          headers: { "X-Auth-Token": authToken },
        });
        if (cancelled) return;
        if (res.status === 401) {
          handleSessionExpired();
          return;
        }
        if (res.ok) {
          const data = await res.json();
          if (!cancelled) setHistory(data.items || []);
        }
      } catch {
        // Silently skip initial history fetch when backend is still waking up
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authToken, handleSessionExpired]);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError("");
    setAuthSuccess("");
    const endpoint = authMode === "register" ? "/api/auth/register" : "/api/auth/login";
    try {
      const res = await fetch(`${API_BASE}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || "Authentication failed.");
      }
      setAuthToken(data.token);
      setCurrentUser(data.user);
      localStorage.setItem("phishnet_token", data.token);
      localStorage.setItem("phishnet_user", JSON.stringify(data.user));
      setPassword("");
      setResult(null);
      setAuthSuccess(
        authMode === "register"
          ? `Account created. Signed in as ${data.user.username}.`
          : `Welcome back, ${data.user.username}.`
      );
      await fetchHistory(data.token);
      scrollToSection("analyzer", mode === "text" ? textareaRef.current : dropZoneRef.current);
    } catch (err) {
      setAuthError(toFriendlyError(err, "Authentication failed. Please try again."));
    }
  };

  const handleLogout = async () => {
    if (authToken) {
      try {
        await fetch(`${API_BASE}/api/auth/logout`, {
          method: "POST",
          headers: { "X-Auth-Token": authToken },
        });
      } catch {
        // Ignore network errors during local logout
      }
    }
    setAuthToken("");
    setCurrentUser(null);
    setResult(null);
    setHistory([]);
    setAuthSuccess("You have been logged out.");
    localStorage.removeItem("phishnet_token");
    localStorage.removeItem("phishnet_user");
  };

  const handleAnalyze = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setResult(null);

    if (mode === "text" && !rawEmail.trim()) {
      setError("Please paste an email or click a sample button first.");
      textareaRef.current?.focus({ preventScroll: true });
      return;
    }
    if (mode === "file" && !emlFile) {
      setError("Please select or drop a .eml file to analyze.");
      dropZoneRef.current?.focus({ preventScroll: true });
      return;
    }

    setLoading(true);
    window.setTimeout(() => scrollToSection("results"), 30);

    try {
      let response;
      if (mode === "text") {
        response = await fetch(`${API_BASE}/api/analyze/text`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...authHeaders,
          },
          body: JSON.stringify({ raw_email: rawEmail }),
        });
      } else {
        const formData = new FormData();
        formData.append("file", emlFile);
        response = await fetch(`${API_BASE}/api/analyze/eml`, {
          method: "POST",
          headers: authHeaders,
          body: formData,
        });
      }

      if (response.status === 401 && authToken) {
        handleSessionExpired();
        throw new Error("Your session has expired or is invalid. Please sign in again.");
      }

      if (!response.ok) {
        let message = "The server returned an error while analyzing the email. Please try again.";
        try {
          const errData = await response.json();
          if (errData?.detail) {
            message =
              response.status === 413
                ? `Upload rejected (413): ${errData.detail}`
                : errData.detail;
          }
        } catch {
          // Keep fallback message if response isn't JSON
        }
        throw new Error(message);
      }

      const data = await response.json();
      setResult(data);
      await fetchHistory();
      window.setTimeout(() => scrollToSection("results"), 40);
    } catch (err) {
      setError(toFriendlyError(err, "Something went wrong while analyzing the email."));
      window.setTimeout(() => scrollToSection("analyzer"), 40);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectHistory = async (scanId) => {
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/history/${scanId}`, {
        headers: authHeaders,
      });
      if (res.status === 401) {
        handleSessionExpired();
        setError("Your session has expired or is invalid. Please sign in again.");
        return;
      }
      if (!res.ok) {
        throw new Error("Could not load saved scan details.");
      }
      const data = await res.json();
      setResult(data);
      window.setTimeout(() => scrollToSection("results"), 40);
    } catch (err) {
      setError(toFriendlyError(err, "Could not load saved scan details."));
    }
  };

  const handleDownloadReport = async (scanId) => {
    if (!scanId) return;
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/reports/${scanId}`, {
        headers: authHeaders,
      });
      if (res.status === 401) {
        handleSessionExpired();
        setError("Your session has expired or is invalid. Please sign in again.");
        return;
      }
      if (!res.ok) {
        throw new Error("Could not download report.");
      }
      const text = await res.text();
      const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `phishnet_report_${scanId}.txt`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setNotice(`Report #${scanId} downloaded.`);
    } catch (err) {
      setError(toFriendlyError(err, "Could not download report."));
    }
  };

  const handleAnalyzeAnother = () => {
    const target = mode === "text" ? textareaRef.current : dropZoneRef.current;
    scrollToSection("analyzer", target);
  };

  return (
    <div className="min-h-screen text-[#f6e9df] flex flex-col">
      <Header
        hasResults={Boolean(result || loading)}
        isSignedIn={Boolean(currentUser)}
        onNavigate={(sectionId) => scrollToSection(sectionId)}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <div className="space-y-2 lg:pt-2">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#f6e9df] leading-tight">
              Is that email safe to trust?
            </h2>
            <p className="text-sm sm:text-base text-[#98877b]">
              Check the sender, links and wording before you click.
            </p>
          </div>

          <Auth
            authMode={authMode}
            setAuthMode={setAuthMode}
            username={username}
            setUsername={setUsername}
            password={password}
            setPassword={setPassword}
            currentUser={currentUser}
            authError={authError}
            setAuthError={setAuthError}
            authSuccess={authSuccess}
            onSubmit={handleAuthSubmit}
            onLogout={handleLogout}
            onViewHistory={() => scrollToSection("history")}
          />
        </div>

        <EmailInput
          mode={mode}
          setMode={setMode}
          rawEmail={rawEmail}
          setRawEmail={setRawEmail}
          emlFile={emlFile}
          setEmlFile={setEmlFile}
          loading={loading}
          error={error}
          setError={setError}
          notice={notice}
          setNotice={setNotice}
          onSubmit={handleAnalyze}
          textareaRef={textareaRef}
          dropZoneRef={dropZoneRef}
        />

        {loading ? (
          <ResultSkeleton />
        ) : (
          result && (
            <ResultCard
              result={result}
              onDownloadReport={handleDownloadReport}
              onAnalyzeAnother={handleAnalyzeAnother}
            />
          )
        )}

        <History
          history={history}
          isSignedIn={Boolean(currentUser)}
          onSelect={handleSelectHistory}
          onDownload={handleDownloadReport}
        />
      </main>
    </div>
  );
}
