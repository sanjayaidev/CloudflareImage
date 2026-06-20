"use client";

import { useEffect, useRef, useState } from "react";

type AspectRatio = { label: string; width: number; height: number };

const ASPECT_RATIOS: AspectRatio[] = [
  { label: "1:1", width: 1024, height: 1024 },
  { label: "16:9", width: 1024, height: 576 },
  { label: "9:16", width: 576, height: 1024 },
];

type HistoryEntry = { p: number; prompt: string; image: string; createdAt: string };

const LS_ACCOUNT = "fluxforge:accountId";
const LS_TOKEN = "fluxforge:apiToken";
const LS_HISTORY = "fluxforge:history";

export default function Page() {
  const [accountId, setAccountId] = useState("");
  const [apiToken, setApiToken] = useState("");
  const [prompt, setPrompt] = useState("");
  const [ratioIndex, setRatioIndex] = useState(0);

  const [isGenerating, setIsGenerating] = useState(false);
  const [status, setStatus] = useState<{ text: string; kind: "idle" | "busy" | "ok" | "err" }>({
    text: "Ready",
    kind: "idle",
  });

  const [currentImage, setCurrentImage] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [selectedHistoryIndex, setSelectedHistoryIndex] = useState<number | null>(null);
  const [selectedPromptText, setSelectedPromptText] = useState("");

  const lastPromptRef = useRef("");

  // load saved creds + history on mount
  useEffect(() => {
    setAccountId(localStorage.getItem(LS_ACCOUNT) || "");
    setApiToken(localStorage.getItem(LS_TOKEN) || "");
    try {
      const raw = localStorage.getItem(LS_HISTORY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setHistory(parsed);
      }
    } catch {
      // ignore malformed history
    }
  }, []);

  useEffect(() => {
    if (accountId) localStorage.setItem(LS_ACCOUNT, accountId);
  }, [accountId]);

  useEffect(() => {
    if (apiToken) localStorage.setItem(LS_TOKEN, apiToken);
  }, [apiToken]);

  function persistHistory(next: HistoryEntry[]) {
    setHistory(next);
    localStorage.setItem(LS_HISTORY, JSON.stringify(next));
  }

  async function handleGenerate() {
    const trimmedPrompt = prompt.trim();

    if (!accountId.trim()) {
      setStatus({ text: "Enter your Cloudflare Account ID", kind: "err" });
      return;
    }
    if (!apiToken.trim()) {
      setStatus({ text: "Enter your Cloudflare API Token", kind: "err" });
      return;
    }
    if (!trimmedPrompt) {
      setStatus({ text: "Enter a prompt", kind: "err" });
      return;
    }
    if (isGenerating) {
      setStatus({ text: "Already generating — please wait...", kind: "busy" });
      return;
    }

    lastPromptRef.current = trimmedPrompt;
    const ratio = ASPECT_RATIOS[ratioIndex];

    setIsGenerating(true);
    setStatus({ text: "Generating image...", kind: "busy" });

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountId: accountId.trim(),
          apiToken: apiToken.trim(),
          prompt: trimmedPrompt,
          width: ratio.width,
          height: ratio.height,
        }),
      });

      const data = await res.json();

      if (!res.ok || data.error) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }

      setCurrentImage(data.image);
      setStatus({ text: "Image generated successfully!", kind: "ok" });

      const nextEntry: HistoryEntry = {
        p: history.length + 1,
        prompt: trimmedPrompt,
        image: data.image,
        createdAt: new Date().toISOString(),
      };
      const nextHistory = [...history, nextEntry];
      persistHistory(nextHistory);
      setSelectedHistoryIndex(nextHistory.length - 1);
      setSelectedPromptText(trimmedPrompt);
    } catch (err: any) {
      setStatus({ text: `Error: ${err.message || "Unknown error"}`, kind: "err" });
    } finally {
      setIsGenerating(false);
    }
  }

  function selectHistory(index: number) {
    const entry = history[index];
    if (!entry) return;
    setSelectedHistoryIndex(index);
    setSelectedPromptText(entry.prompt);
    setCurrentImage(entry.image);
  }

  function copySelectedPrompt() {
    if (!selectedPromptText) return;
    navigator.clipboard.writeText(selectedPromptText);
    setStatus({ text: "Copied to clipboard!", kind: "ok" });
  }

  function downloadCurrentImage() {
    if (!currentImage) return;
    const a = document.createElement("a");
    a.href = currentImage;
    a.download = `flux-forge-${Date.now()}.jpg`;
    a.click();
  }

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">
            flux<span>forge</span>
          </div>
          <div className="brand-sub">workers ai · flux-1-schnell</div>
        </div>
        <div className="topbar-meta">100,000 req/day free tier</div>
      </header>

      <main className="main">
        <section className="panel panel-controls">
          <div className="field-group">
            <label className="field-label" htmlFor="account-id">
              Account ID
            </label>
            <input
              id="account-id"
              type="text"
              placeholder="cloudflare account id"
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="api-token">
              API Token
            </label>
            <input
              id="api-token"
              type="password"
              placeholder="workers ai token"
              value={apiToken}
              onChange={(e) => setApiToken(e.target.value)}
            />
            <div className="field-hint">
              Free, no card needed.{" "}
              <a href="https://dash.cloudflare.com" target="_blank" rel="noreferrer">
                dash.cloudflare.com
              </a>{" "}
              → My Profile → API Tokens → "Workers AI" template.
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="prompt">
              Prompt
            </label>
            <textarea
              id="prompt"
              placeholder="describe the image you want..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label className="field-label">Aspect ratio</label>
            <div className="ratio-row">
              {ASPECT_RATIOS.map((r, i) => (
                <div
                  key={r.label}
                  className={`ratio-chip ${i === ratioIndex ? "active" : ""}`}
                  onClick={() => setRatioIndex(i)}
                >
                  {r.label}
                </div>
              ))}
            </div>
          </div>

          <button className="generate-btn" onClick={handleGenerate} disabled={isGenerating}>
            {isGenerating ? "Generating…" : "Generate image"}
          </button>

          <div className="status-row">
            <span className={`status-dot ${status.kind === "idle" ? "" : status.kind}`} />
            <span>{status.text}</span>
          </div>
        </section>

        <section className="panel panel-output">
          <div className="frame">
            {currentImage ? (
              <img src={currentImage} alt={lastPromptRef.current || "Generated output"} />
            ) : (
              <div className="frame-empty">
                Nothing generated yet.
                <br />
                Fill in your credentials and prompt, then generate.
              </div>
            )}
            {isGenerating && <div className="scanline" />}
            {currentImage && !isGenerating && (
              <div className="frame-actions">
                <button className="icon-btn" onClick={downloadCurrentImage}>
                  Download
                </button>
              </div>
            )}
          </div>

          <div className="history-section">
            <div className="history-head">
              <h2>History</h2>
              <span className="history-count">{history.length} prompt(s)</span>
            </div>

            {history.length === 0 ? (
              <div className="history-empty">Generated prompts will appear here.</div>
            ) : (
              <div className="history-strip">
                {history.map((entry, i) => (
                  <div
                    key={entry.p}
                    className={`history-card ${i === selectedHistoryIndex ? "active" : ""}`}
                    onClick={() => selectHistory(i)}
                  >
                    <div className="history-card-thumb">
                      <img src={entry.image} alt={entry.prompt} />
                    </div>
                    <div className="history-card-body">
                      <div className="history-card-id">p:{entry.p}</div>
                      <div className="history-card-prompt">{entry.prompt}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {selectedHistoryIndex !== null && (
              <div className="selected-prompt-row">
                <textarea
                  value={selectedPromptText}
                  onChange={(e) => setSelectedPromptText(e.target.value)}
                />
                <button className="copy-btn" onClick={copySelectedPrompt}>
                  Copy
                </button>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
