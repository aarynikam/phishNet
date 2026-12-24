import { useRef, useState } from "react";
import { PHISHING_SAMPLE, SAFE_SAMPLE } from "../constants";

function formatFileSize(bytes) {
  if (!bytes && bytes !== 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function EmailInput({
  mode,
  setMode,
  rawEmail,
  setRawEmail,
  emlFile,
  setEmlFile,
  loading,
  error,
  setError,
  onSubmit,
}) {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  const acceptFile = (file) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".eml")) {
      setError("Please select or drop a .eml email file.");
      return;
    }
    setError("");
    setEmlFile(file);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const droppedFile = e.dataTransfer?.files?.[0];
    acceptFile(droppedFile);
  };

  const handleDropZoneKeyDown = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fileInputRef.current?.click();
    }
  };

  return (
    <section
      aria-label="Email analyzer input"
      className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 sm:p-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <div
          className="inline-flex rounded-lg bg-slate-100 p-1 self-start"
          role="tablist"
          aria-label="Email input method"
        >
          <button
            type="button"
            role="tab"
            id="tab-text"
            aria-selected={mode === "text"}
            aria-controls="panel-text"
            onClick={() => {
              setMode("text");
              setError("");
            }}
            className={`px-4 py-2 rounded-md text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              mode === "text"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Paste Email Content
          </button>
          <button
            type="button"
            role="tab"
            id="tab-file"
            aria-selected={mode === "file"}
            aria-controls="panel-file"
            onClick={() => {
              setMode("file");
              setError("");
            }}
            className={`px-4 py-2 rounded-md text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              mode === "file"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Upload .eml File
          </button>
        </div>

        {mode === "text" && (
          <div className="flex flex-wrap gap-2 text-xs">
            <button
              type="button"
              onClick={() => {
                setRawEmail(PHISHING_SAMPLE);
                setError("");
              }}
              className="px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-800 hover:bg-red-100 font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
            >
              Load Phishing Sample
            </button>
            <button
              type="button"
              onClick={() => {
                setRawEmail(SAFE_SAMPLE);
                setError("");
              }}
              className="px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              Load Safe Sample
            </button>
          </div>
        )}
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        {mode === "text" ? (
          <div id="panel-text" role="tabpanel" aria-labelledby="tab-text">
            <label htmlFor="raw-email-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Raw email text (headers + message body)
            </label>
            <textarea
              id="raw-email-input"
              rows={9}
              value={rawEmail}
              onChange={(e) => setRawEmail(e.target.value)}
              placeholder="Paste raw email text (including From, Reply-To, Subject, and message body)..."
              className="w-full rounded-lg border border-slate-300 bg-slate-50/50 p-3 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
            />
          </div>
        ) : (
          <div id="panel-file" role="tabpanel" aria-labelledby="tab-file">
            <div
              role="button"
              tabIndex={0}
              aria-label="Drop a .eml file here or press Enter to browse"
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onKeyDown={handleDropZoneKeyDown}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-8 text-center transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                isDragging
                  ? "border-blue-600 bg-blue-50"
                  : "border-slate-300 bg-slate-50/60 hover:border-blue-400 hover:bg-slate-50"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".eml"
                className="sr-only"
                onChange={(e) => acceptFile(e.target.files?.[0] || null)}
              />
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={`w-9 h-9 mx-auto mb-2.5 ${
                  isDragging ? "text-blue-600" : "text-slate-400"
                }`}
                aria-hidden="true"
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
              <p className="text-sm font-semibold text-slate-800">
                {isDragging
                  ? "Drop your .eml file to load it"
                  : "Drag & drop a .eml file here, or click to browse"}
              </p>
              <p className="text-xs text-slate-600 mt-1">
                Files are inspected safely as untrusted text without opening attachments or visiting links.
              </p>
            </div>

            {emlFile && (
              <div className="mt-3 flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-blue-50 border border-blue-200 text-xs">
                <span className="font-mono text-blue-900 truncate">
                  {emlFile.name} ({formatFileSize(emlFile.size)})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setEmlFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                  className="text-blue-800 hover:text-blue-950 font-semibold shrink-0 underline focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
                >
                  Remove
                </button>
              </div>
            )}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm"
          >
            {error}
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold px-6 py-2.5 rounded-lg shadow-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            {loading && (
              <span
                className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin"
                aria-hidden="true"
              />
            )}
            <span>{loading ? "Analyzing Email..." : "Analyze Email"}</span>
          </button>

          <p className="text-xs text-slate-600">
            Note: The backend server may take about a minute to wake up on the first request.
          </p>
        </div>
      </form>
    </section>
  );
}
