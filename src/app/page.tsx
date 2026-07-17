"use client";

import { useState } from "react";

interface Stats {
  plaintextBytes: number;
  compressedBytes: number;
  payloadBytes: number;
  coverWords: number;
  pdfPages?: number;
}

interface EmbedResponse {
  pdfBase64: string;
  coverText: string;
  stats: Stats;
}

interface ExtractResponse {
  message: string;
  coverText: string;
  stats: Stats;
}

function StageTable({ stats }: { stats: Stats }) {
  const rows: [string, string][] = [
    ["1. Secret message", `${stats.plaintextBytes} bytes`],
    ["2. Deflate", `${stats.compressedBytes} bytes`],
    ["3. 3DES + salt + IV", `${stats.payloadBytes} bytes`],
    ["4. Base23 letters", `${stats.coverWords} letters`],
    ["5. Cover words", `${stats.coverWords} words`],
  ];
  if (stats.pdfPages !== undefined) rows.push(["6. PDF", `${stats.pdfPages} pages`]);

  return (
    <div className="rounded-lg border border-slate-700 bg-slate-900/60">
      <div className="border-b border-slate-700 px-4 py-2 text-xs font-medium uppercase tracking-wider text-slate-400">
        Pipeline
      </div>
      <div className="divide-y divide-slate-800">
        {rows.map(([stage, value]) => (
          <div key={stage} className="flex justify-between px-4 py-2 text-sm">
            <span className="text-slate-300">{stage}</span>
            <span className="font-mono text-emerald-400">{value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Home() {
  const [tab, setTab] = useState<"hide" | "reveal">("hide");

  const [message, setMessage] = useState("Attack at dawn");
  const [hidePassword, setHidePassword] = useState("");
  const [embedResult, setEmbedResult] = useState<EmbedResponse | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [revealPassword, setRevealPassword] = useState("");
  const [extractResult, setExtractResult] = useState<ExtractResponse | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleHide() {
    setBusy(true);
    setError("");
    setEmbedResult(null);
    try {
      const res = await fetch("/api/embed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, password: hidePassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setEmbedResult(data);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function handleReveal() {
    if (!file) {
      setError("Choose a PDF first.");
      return;
    }
    setBusy(true);
    setError("");
    setExtractResult(null);
    try {
      const form = new FormData();
      form.append("pdf", file);
      form.append("password", revealPassword);
      const res = await fetch("/api/extract", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setExtractResult(data);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function downloadPdf() {
    if (!embedResult) return;
    const bytes = Uint8Array.from(atob(embedResult.pdfBase64), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "notice.pdf";
    link.click();
    URL.revokeObjectURL(url);
  }

  const inputClass =
    "w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 " +
    "placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none";

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-12 text-slate-100">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-2xl font-semibold">Text Steganography</h1>
        <p className="mt-2 text-sm text-slate-400">
          Secret message → deflate → 3DES → Base23 → acronym cover text → PDF
        </p>

        <div className="mt-8 flex gap-1 rounded-lg border border-slate-800 bg-slate-900/60 p-1">
          {(["hide", "reveal"] as const).map((name) => (
            <button
              key={name}
              onClick={() => {
                setTab(name);
                setError("");
              }}
              className={`flex-1 rounded-md px-4 py-2 text-sm font-medium capitalize transition ${
                tab === name ? "bg-emerald-600 text-white" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {name}
            </button>
          ))}
        </div>

        {tab === "hide" ? (
          <section className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-sm text-slate-300">Secret message</label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={4}
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm text-slate-300">Password</label>
              <input
                type="password"
                value={hidePassword}
                onChange={(e) => setHidePassword(e.target.value)}
                placeholder="Never stored in the PDF"
                className={inputClass}
              />
            </div>
            <button
              onClick={handleHide}
              disabled={busy || !message || !hidePassword}
              className="w-full rounded-lg bg-emerald-600 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-500 disabled:opacity-40"
            >
              {busy ? "Working…" : "Hide in PDF"}
            </button>

            {embedResult && (
              <>
                <StageTable stats={embedResult.stats} />
                <div>
                  <label className="mb-1.5 block text-sm text-slate-300">
                    Cover text{" "}
                    <span className="text-slate-500">— first letter of each word is the payload</span>
                  </label>
                  <p className="max-h-40 overflow-y-auto rounded-lg border border-slate-700 bg-slate-900 p-3 font-mono text-xs leading-relaxed text-slate-400">
                    {embedResult.coverText}
                  </p>
                </div>
                <button
                  onClick={downloadPdf}
                  className="w-full rounded-lg border border-emerald-600 py-2.5 text-sm font-medium text-emerald-400 transition hover:bg-emerald-600/10"
                >
                  Download PDF
                </button>
              </>
            )}
          </section>
        ) : (
          <section className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-sm text-slate-300">Stego PDF</label>
              <input
                type="file"
                accept="application/pdf"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-400 file:mr-3 file:rounded file:border-0 file:bg-slate-800 file:px-3 file:py-1 file:text-slate-300"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm text-slate-300">Password</label>
              <input
                type="password"
                value={revealPassword}
                onChange={(e) => setRevealPassword(e.target.value)}
                className={inputClass}
              />
            </div>
            <button
              onClick={handleReveal}
              disabled={busy || !file || !revealPassword}
              className="w-full rounded-lg bg-emerald-600 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-500 disabled:opacity-40"
            >
              {busy ? "Working…" : "Reveal message"}
            </button>

            {extractResult && (
              <>
                <div>
                  <label className="mb-1.5 block text-sm text-slate-300">Recovered message</label>
                  <p className="whitespace-pre-wrap rounded-lg border border-emerald-700 bg-emerald-950/40 p-3 text-sm text-emerald-100">
                    {extractResult.message}
                  </p>
                </div>
                <StageTable stats={extractResult.stats} />
              </>
            )}
          </section>
        )}

        {error && (
          <p className="mt-4 rounded-lg border border-red-800 bg-red-950/40 p-3 text-sm text-red-300">
            {error}
          </p>
        )}
      </div>
    </main>
  );
}
