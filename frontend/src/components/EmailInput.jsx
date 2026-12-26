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
  notice,
  setNotice,
  onSubmit,
  textareaRef,
  dropZoneRef,
}) {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  const acceptFile = (file) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".eml")) {
      setError("Please select or drop a .eml email file.");
      setNotice("");
      return;
    }
    setError("");
    setEmlFile(file);
    setNotice(`Loaded file: ${file.name}`);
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

  const loadSample = (content, label) => {
    setRawEmail(content);
    setError("");
    setNotice(`${label} loaded. Click Analyze Email to inspect it.`);
    textareaRef?.current?.focus({ preventScroll: true });
  };

  return (
    <section
      id="analyzer"
      aria-label="Email analyzer input"
      className="scroll-mt-28 bg-[#171311] rounded-[4px] border border-[#4a382d] p-5 sm:p-6"
    >
      <div className="mb-5">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#f6e9df]">
          Inspect an Email
        </h2>
        <p className="text-xs sm:text-sm text-[#98877b] mt-1">
          Paste raw email content (with headers) or drop an{" "}
          <span className="font-mono text-xs bg-[#0f0c0b] border border-[#4a382d] px-1.5 py-0.5 rounded-[4px] text-[#f6e9df]">
            .eml
          </span>{" "}
          file for static rule and ML analysis.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <div
          className="inline-flex rounded-[4px] bg-[#0f0c0b] p-0.5 self-start border border-[#4a382d]"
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
              setNotice("");
            }}
            className={`px-3.5 py-1.5 rounded-[4px] text-xs sm:text-sm font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d98a55] ${
              mode === "text"
                ? "bg-[#d98a55] text-[#1c0d03]"
                : "text-[#f6e9df] hover:text-[#d98a55]"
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
              setNotice("");
            }}
            className={`px-3.5 py-1.5 rounded-[4px] text-xs sm:text-sm font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d98a55] ${
              mode === "file"
                ? "bg-[#d98a55] text-[#1c0d03]"
                : "text-[#f6e9df] hover:text-[#d98a55]"
            }`}
          >
            Upload .eml File
          </button>
        </div>

        {mode === "text" && (
          <div className="flex flex-wrap gap-2 text-xs">
            <button
              type="button"
              onClick={() => loadSample(PHISHING_SAMPLE, "Phishing sample")}
              className="px-3.5 py-1.5 rounded-[4px] border border-red-500/70 bg-red-950/35 text-red-200 hover:bg-red-950/65 active:scale-[0.98] font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
            >
              Load Phishing Sample
            </button>
            <button
              type="button"
              onClick={() => loadSample(SAFE_SAMPLE, "Safe sample")}
              className="px-3.5 py-1.5 rounded-[4px] border border-emerald-500/70 bg-emerald-950/35 text-emerald-200 hover:bg-emerald-950/65 active:scale-[0.98] font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              Load Safe Sample
            </button>
          </div>
        )}
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        {mode === "text" ? (
          <div id="panel-text" role="tabpanel" aria-labelledby="tab-text">
            <label htmlFor="raw-email-input" className="block text-xs font-bold text-[#f6e9df] mb-1.5">
              Raw email text (headers + message body)
            </label>
            <textarea
              ref={textareaRef}
              id="raw-email-input"
              rows={9}
              value={rawEmail}
              onChange={(e) => setRawEmail(e.target.value)}
              placeholder="Paste raw email text (including From, Reply-To, Subject, and message body)..."
              className="w-full rounded-[4px] border border-[#4a382d] bg-[#0f0c0b] p-3.5 font-mono text-[13px] leading-relaxed text-[#f6e9df] placeholder:text-[#98877b] transition focus:outline-none focus:ring-1 focus:ring-[#d98a55] focus:border-[#d98a55]"
            />
          </div>
        ) : (
          <div id="panel-file" role="tabpanel" aria-labelledby="tab-file">
            <div
              ref={dropZoneRef}
              role="button"
              tabIndex={0}
              aria-label="Drop a .eml file here or press Enter to browse"
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onKeyDown={handleDropZoneKeyDown}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-[4px] p-8 sm:p-10 text-center transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d98a55] ${
                isDragging
                  ? "border-[#d98a55] bg-[#2e1b12]/60"
                  : "border-[#4a382d] bg-[#0f0c0b] hover:border-[#d98a55]/70"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".eml"
                className="sr-only"
                onChange={(e) => acceptFile(e.target.files?.[0] || null)}
              />
              <div
                className={`w-11 h-11 rounded-[4px] border mx-auto mb-3 flex items-center justify-center transition ${
                  isDragging
                    ? "bg-[#d98a55] border-[#d98a55] text-[#1c0d03]"
                    : "bg-[#171311] border-[#4a382d] text-[#d98a55]"
                }`}
                aria-hidden="true"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-5 h-5"
                >
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="17 8 12 3 7 8" />
                  <line x1="12" y1="3" x2="12" y2="15" />
                </svg>
              </div>
              <p className="text-sm font-bold text-[#f6e9df]">
                {isDragging
                  ? "Release to load your .eml file"
                  : emlFile
                    ? emlFile.name
                    : "Drag & drop a .eml file here, or click to browse"}
              </p>
              <p className="text-xs text-[#98877b] mt-1">
                {emlFile
                  ? `${formatFileSize(emlFile.size)} • Ready to analyze safely as untrusted text`
                  : "Files are parsed safely as untrusted text without opening attachments or visiting links."}
              </p>
            </div>

            {emlFile && (
              <div className="mt-3 flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[4px] bg-[#0f0c0b] border border-[#4a382d] text-xs">
                <span className="font-mono text-[#f6e9df] truncate">
                  {emlFile.name} ({formatFileSize(emlFile.size)})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setEmlFile(null);
                    setNotice("");
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                  className="text-[#d98a55] hover:underline font-bold shrink-0 underline-offset-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d98a55] rounded-[4px]"
                >
                  Remove
                </button>
              </div>
            )}
          </div>
        )}

        {notice && !error && (
          <div
            role="status"
            className="px-3.5 py-2 rounded-[4px] bg-emerald-950/45 border border-emerald-500/60 text-emerald-200 text-xs font-medium"
          >
            {notice}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="p-3 rounded-[4px] bg-red-950/50 border border-red-500/60 text-red-200 text-sm"
          >
            {error}
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 bg-[#d98a55] hover:brightness-105 active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed text-[#1c0d03] font-bold text-sm px-6 py-2.5 rounded-[4px] transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d98a55] focus-visible:ring-offset-2 focus-visible:ring-offset-[#171311]"
          >
            {loading && (
              <span
                className="w-4 h-4 border-2 border-[#1c0d03]/30 border-t-[#1c0d03] rounded-full animate-spin"
                aria-hidden="true"
              />
            )}
            <span>{loading ? "Analyzing Email..." : "Analyze Email"}</span>
          </button>

          <p className="text-xs text-[#98877b]">
            First request may take about a minute if the server is waking up.
          </p>
        </div>
      </form>
    </section>
  );
}
