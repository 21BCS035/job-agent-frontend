import { useCallback, useMemo, useState } from "react";
import axios from "axios";
import { AnimatePresence, motion } from "framer-motion";

const MotionButton = motion.button;
const MotionDiv = motion.div;

const API_BASE = String(
  import.meta.env.VITE_API_URL ?? import.meta.env.BACKEND_URL ?? ""
)
  .trim()
  .replace(/\/$/, "");

function normalizeApplyResponse(raw, fallbackToEmail) {
  if (!raw || typeof raw !== "object") {
    return {
      ok: false,
      message: "Unexpected response from server.",
      to: fallbackToEmail || "",
      subject: "",
      body: "",
      coverLetter: "",
    };
  }

  const payload = raw.data && typeof raw.data === "object" ? raw.data : raw;
  const to =
    payload.to ??
    payload.receiverEmail ??
    payload.recipient ??
    payload.emailTo ??
    fallbackToEmail ??
    "";

  const subject =
    payload.subject ?? raw.subject ?? payload.emailSubject ?? "";
  const body =
    payload.body ??
    payload.emailBody ??
    payload.message ??
    payload.text ??
    raw.body ??
    "";
  const coverLetter = payload.coverLetter ?? payload.cover_letter ?? "";

  const explicitSuccess = raw.success === true;
  const explicitFailure = raw.success === false;
  const hasContent = Boolean(
    String(subject).trim() || String(body).trim() || String(coverLetter).trim()
  );
  const ok =
    explicitFailure ? false : explicitSuccess || (!explicitFailure && hasContent);

  const message =
    raw.message ??
    raw.error ??
    (ok ? "" : "Something went wrong. Try again.");

  return { ok, message, to, subject, body, coverLetter };
}

function CopyChip({ label, text }) {
  const [copied, setCopied] = useState(false);

  const onCopy = useCallback(async () => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }, [text]);

  return (
    <button
      type="button"
      onClick={onCopy}
      disabled={!text}
      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-300 transition hover:border-violet-400/40 hover:bg-violet-500/10 hover:text-white disabled:cursor-not-allowed disabled:pointer-events-none disabled:opacity-40"
    >
      {copied ? "Copied" : label}
      <span aria-hidden className="text-zinc-500">
        ↗
      </span>
    </button>
  );
}

export default function App() {
  const [jobUrl, setJobUrl] = useState("");
  const [receiverEmail, setReceiverEmail] = useState("");
  const [sendEmail, setSendEmail] = useState(true);
  const [resume, setResume] = useState(null);
  const [dragActive, setDragActive] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [emailPreview, setEmailPreview] = useState(null);

  const canSubmit = useMemo(
    () =>
      Boolean(API_BASE) &&
      Boolean(jobUrl.trim()) &&
      resume != null &&
      !loading,
    [jobUrl, resume, loading]
  );

  const onFile = (file) => {
    if (!file) return;
    setResume(file);
  };

  const handleSubmit = async () => {
    if (!canSubmit || !resume || !API_BASE) return;

    const sendEmailPayload = sendEmail;

    const formData = new FormData();
    formData.append("jobUrl", jobUrl.trim());
    if (receiverEmail.trim()) {
      formData.append("receiverEmail", receiverEmail.trim());
    }
    formData.append("sendEmail", sendEmailPayload ? "true" : "false");
    formData.append("resume", resume);

    setLoading(true);
    setError(null);
    setEmailPreview(null);

    try {
      const res = await axios.post(`${API_BASE}/apply`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 120_000,
      });
      const normalized = normalizeApplyResponse(
        res.data,
        receiverEmail.trim()
      );
      if (normalized.ok) {
        setEmailPreview({ ...normalized, sendEmailRequested: sendEmailPayload });
      } else {
        setError(normalized.message || "Request completed without email content.");
      }
    } catch (err) {
      const msg =
        err.response?.data?.message ??
        err.response?.data?.error ??
        err.message ??
        "Network error — is the API running?";
      setError(String(msg));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-zinc-950 font-sans text-zinc-100 antialiased">
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_-20%,rgba(139,92,246,0.22),transparent)]"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.35] [background-image:linear-gradient(to_right,rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.04)_1px,transparent_1px)] [background-size:48px_48px]"
        aria-hidden
      />

      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col px-4 pb-16 pt-10 sm:px-6 lg:px-8 lg:pt-14">
        <header className="mb-10 flex flex-col gap-6 lg:mb-14 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-violet-300/90">
              Agentic outreach
            </p>
            <h1 className="text-balance text-3xl font-semibold tracking-tight text-white sm:text-4xl lg:text-[2.35rem] lg:leading-tight">
              Apply with context, not templates.
            </h1>
            <p className="mt-3 max-w-xl text-pretty text-sm leading-relaxed text-zinc-400 sm:text-[15px]">
              Paste a job link,attach your résumé, and let the agent sent
              a human-grade note. After generation, you&apos;ll see exactly what
              was sent — subject, body, and recipient — in one place.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
            <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 font-medium text-emerald-300/90">
              Live preview after run
            </span>
          </div>
        </header>

        <main className="grid flex-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-10 xl:gap-12">
          <section className="flex flex-col">
            <div className="rounded-2xl border border-white/[0.08] bg-zinc-900/40 p-6 shadow-[0_0_0_1px_rgba(255,255,255,0.02)_inset] backdrop-blur-xl sm:p-8">
              <h2 className="text-sm font-semibold text-white">Run application</h2>
              <p className="mt-1 text-xs text-zinc-500">
                Job URL and résumé are required.
              </p>

              <div className="mt-6 space-y-5">
                <div>
                  <label
                    htmlFor="jobUrl"
                    className="mb-1.5 block text-xs font-medium text-zinc-400"
                  >
                    Job posting URL{" "}
                    <span className="text-violet-400" aria-hidden>
                      *
                    </span>
                  </label>
                  <input
                    id="jobUrl"
                    required
                    className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none ring-violet-500/0 transition placeholder:text-zinc-600 focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/30"
                    placeholder="https://company.com/careers/…"
                    value={jobUrl}
                    onChange={(e) => setJobUrl(e.target.value)}
                    autoComplete="url"
                  />
                </div>

                <div>
                  <label
                    htmlFor="receiverEmail"
                    className="mb-1.5 block text-xs font-medium text-zinc-400"
                  >
                    Recipient email{" "}
                    <span className="font-normal text-zinc-600">(optional)</span>
                  </label>
                  <input
                    id="receiverEmail"
                    type="email"
                    className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/30"
                    placeholder="hiring@company.com"
                    value={receiverEmail}
                    onChange={(e) => setReceiverEmail(e.target.value)}
                    autoComplete="email"
                  />
                </div>

                <div className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-black/20 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-white">Send email</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={sendEmail}
                    aria-label="Send email after generation"
                    onClick={() => setSendEmail((v) => !v)}
                    className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/60 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 ${
                      sendEmail ? "bg-violet-600" : "bg-zinc-700"
                    }`}
                  >
                    <span
                      aria-hidden
                      className={`absolute top-1 left-1 block h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 ease-out ${
                        sendEmail ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>

                <div>
                  <span className="mb-1.5 block text-xs font-medium text-zinc-400">
                    Résumé (PDF){" "}
                    <span className="text-violet-400" aria-hidden>
                      *
                    </span>
                  </span>
                  <label
                    htmlFor="resume"
                    onDragEnter={(e) => {
                      e.preventDefault();
                      setDragActive(true);
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragActive(true);
                    }}
                    onDragLeave={() => setDragActive(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragActive(false);
                      const f = e.dataTransfer.files?.[0];
                      if (f) onFile(f);
                    }}
                    className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-8 text-center transition ${
                      dragActive
                        ? "border-violet-400/60 bg-violet-500/10"
                        : "border-white/15 bg-black/20 hover:border-white/25"
                    }`}
                  >
                    <span className="text-sm font-medium text-zinc-200">
                      {resume ? resume.name : "Drop PDF here or browse"}
                    </span>
                    <span className="mt-1 text-xs text-zinc-500">
                      Only PDF accepted
                    </span>
                    <input
                      id="resume"
                      name="resume"
                      type="file"
                      accept=".pdf,application/pdf"
                      required
                      className="sr-only"
                      onChange={(e) => onFile(e.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>

              <MotionButton
                type="button"
                layout
                disabled={!canSubmit}
                whileTap={canSubmit ? { scale: 0.98 } : {}}
                whileHover={canSubmit ? { scale: 1.01 } : {}}
                onClick={handleSubmit}
                className="mt-8 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-violet-900/30 transition disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
              >
                {loading ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    Generating…
                  </>
                ) : (
                  <>Generate &amp; apply</>
                )}
              </MotionButton>
            </div>
          </section>

          <section className="flex min-h-[320px] flex-col lg:min-h-0">
            <div className="flex h-full min-h-[28rem] flex-col rounded-2xl border border-white/[0.08] bg-zinc-900/25 p-6 shadow-inner shadow-black/40 backdrop-blur-xl sm:p-8">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    Outbound preview
                  </h2>
                  <p className="mt-1 text-xs text-zinc-500">
                    Recipient, subject, and body .
                  </p>
                </div>
              </div>

              <AnimatePresence mode="wait">
                {loading && (
                  <MotionDiv
                    key="loading"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="flex flex-1 flex-col rounded-xl border border-white/5 bg-black/20 p-6"
                  >
                    <div className="mb-4 h-3 w-1/3 animate-pulse rounded bg-white/10" />
                    <div className="mb-2 h-3 w-full animate-pulse rounded bg-white/[0.06]" />
                    <div className="mb-2 h-3 w-5/6 animate-pulse rounded bg-white/[0.06]" />
                    <div className="mb-2 h-3 w-4/6 animate-pulse rounded bg-white/[0.06]" />
                    <div className="mt-auto text-center text-xs text-zinc-500">
                      Parsing listing and drafting message…
                    </div>
                  </MotionDiv>
                )}

                {!loading && error && (
                  <MotionDiv
                    key="error"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="flex flex-1 flex-col rounded-xl border border-red-500/25 bg-red-950/20 p-5"
                  >
                    <p className="text-xs font-semibold uppercase tracking-wider text-red-300/90">
                      Could not complete
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-red-100/90">
                      {error}
                    </p>
                  </MotionDiv>
                )}

                {!loading && !error && emailPreview && (
                  <MotionDiv
                    key="success"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.35 }}
                    className="flex flex-1 flex-col gap-4 overflow-hidden"
                  >
                    <div
                      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
                        emailPreview.sendEmailRequested
                          ? "border-emerald-500/20 bg-emerald-500/[0.07]"
                          : "border-amber-500/25 bg-amber-500/[0.08]"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`flex h-8 w-8 items-center justify-center rounded-full text-lg leading-none ${
                            emailPreview.sendEmailRequested
                              ? "bg-emerald-500/20 text-emerald-200"
                              : "bg-amber-500/20 text-amber-100"
                          }`}
                        >
                          ✓
                        </span>
                        <div>
                          <p
                            className={`text-sm font-semibold ${
                              emailPreview.sendEmailRequested
                                ? "text-emerald-100"
                                : "text-amber-100"
                            }`}
                          >
                            {emailPreview.sendEmailRequested
                              ? "Email sent"
                              : "Draft ready"}
                          </p>
                          <p
                            className={`text-xs ${
                              emailPreview.sendEmailRequested
                                ? "text-emerald-200/70"
                                : "text-amber-200/80"
                            }`}
                          >
                            {emailPreview.sendEmailRequested
                              ? emailPreview.to
                                ? `Sent to ${emailPreview.to}`
                                : "Message was dispatched."
                              : "Sending email was off."}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-xl border border-white/10 bg-black/25 p-4">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                          To
                        </p>
                        <p className="mt-1 break-all text-sm font-medium text-white">
                          {emailPreview.to || (
                            <span className="font-normal text-zinc-500">
                              Not specified — draft only
                            </span>
                          )}
                        </p>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-black/25 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                              Subject
                            </p>
                            <p className="mt-1 text-sm font-medium text-white">
                              {emailPreview.subject || (
                                <span className="text-zinc-500">(no subject)</span>
                              )}
                            </p>
                          </div>
                          <CopyChip label="Copy" text={emailPreview.subject} />
                        </div>
                      </div>
                    </div>

                    <div className="flex min-h-0 flex-1 flex-col rounded-xl border border-white/10 bg-black/30">
                      <div className="flex items-center justify-between border-b border-white/5 px-4 py-2.5">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                          Message body
                        </span>
                        <CopyChip label="Copy body" text={emailPreview.body} />
                      </div>
                      <div className="min-h-[200px] flex-1 overflow-y-auto p-4">
                        <pre className="whitespace-pre-wrap break-words font-sans text-[13px] leading-relaxed text-zinc-200">
                          {emailPreview.body || (
                            <span className="text-zinc-500">(empty body)</span>
                          )}
                        </pre>
                      </div>
                    </div>

                    {emailPreview.coverLetter ? (
                      <div className="flex flex-col rounded-xl border border-white/10 bg-black/25">
                        <div className="flex items-center justify-between border-b border-white/5 px-4 py-2.5">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                            Cover letter
                          </span>
                          <CopyChip
                            label="Copy"
                            text={emailPreview.coverLetter}
                          />
                        </div>
                        <div className="max-h-56 overflow-y-auto p-4">
                          <pre className="whitespace-pre-wrap break-words font-sans text-[13px] leading-relaxed text-zinc-300">
                            {emailPreview.coverLetter}
                          </pre>
                        </div>
                      </div>
                    ) : null}
                  </MotionDiv>
                )}

                {!loading && !error && !emailPreview && (
                  <MotionDiv
                    key="empty"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-black/15 px-6 py-12 text-center"
                  >
                    <div className="mb-3 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                      Waiting for run
                    </div>
                    <p className="max-w-xs text-sm text-zinc-400">
                      Submit the form to see the generated subject line, full
                      email body, and recipient here.
                    </p>
                  </MotionDiv>
                )}
              </AnimatePresence>
            </div>
          </section>
        </main>

      </div>
    </div>
  );
}
