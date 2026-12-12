import { useEffect, useState } from "react";
import type { FormEvent } from "react";

import {
  AlertCircle,
  Bookmark,
  Check,
  Compass,
  GitFork,
  LoaderCircle,
  RefreshCw,
  Trash2,
} from "lucide-react";

import { api } from "../api";
import type { User } from "../api";

import OnboardingReport from "../components/OnboardingReport";

import type {
  GeneratedReport,
  SavedReport,
  SavedReportSummary,
  OnboardingReport as ReportData,
} from "../types/reports";


type Tab = "onboarding" | "saved";

type Operation =
  | "generating"
  | "saving"
  | "loading"
  | "deleting"
  | null;


export default function Dashboard(
  _props: { user?: User },
) {
  const [tab, setTab] = useState<Tab>("onboarding");

  const [repositoryUrl, setRepositoryUrl] = useState("");

  const [generated, setGenerated] =
    useState<GeneratedReport | null>(null);

  const [activeReport, setActiveReport] =
    useState<ReportData | null>(null);

  const [savedReportId, setSavedReportId] =
    useState<number | null>(null);

  const [savedReports, setSavedReports] =
    useState<SavedReportSummary[]>([]);

  const [operation, setOperation] =
    useState<Operation>(null);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [elapsed, setElapsed] = useState(0);

  const busy = operation !== null;


  // Measure elapsed time during report generation.

  useEffect(() => {
    if (operation !== "generating") {
      return;
    }

    const start = performance.now();

    const interval = window.setInterval(() => {
      setElapsed(
        (performance.now() - start) / 1000,
      );
    }, 100);

    return () => window.clearInterval(interval);
  }, [operation]);


  function showError(error: unknown) {
    setError(
      error instanceof Error
        ? error.message
        : "An unexpected error occurred.",
    );
  }

    async function handleGenerate(event: FormEvent) {
    event.preventDefault();

    if (busy || !repositoryUrl.trim()) {
      return;
    }

    setError("");
    setNotice("");
    setElapsed(0);
    setOperation("generating");

    try {
      const response = await api<GeneratedReport>(
        "/tools/onboarding/generate",
        {
          method: "POST",
          body: JSON.stringify({
            repository_url: repositoryUrl.trim(),
          }),
        },
      );

      setGenerated(response);
      setActiveReport(response.report);
      setSavedReportId(null);

    } catch (error) {
      showError(error);

    } finally {
      setOperation(null);
    }
  }

    async function handleSave() {
    if (!generated || savedReportId !== null || busy) {
      return;
    }

    setError("");
    setNotice("");
    setOperation("saving");

    try {
      const saved = await api<SavedReportSummary>(
        "/reports",
        {
          method: "POST",
          body: JSON.stringify(generated),
        },
      );

      setSavedReportId(saved.id);
      setNotice("Report saved successfully.");

    } catch (error) {
      showError(error);

    } finally {
      setOperation(null);
    }
  }

    async function loadSavedReports() {
    if (busy) {
      return;
    }

    setError("");
    setNotice("");
    setOperation("loading");

    try {
      const reports = await api<SavedReportSummary[]>(
        "/reports",
      );

      setSavedReports(reports);

    } catch (error) {
      showError(error);

    } finally {
      setOperation(null);
    }
  }


  function openSavedTab() {
    setTab("saved");
    void loadSavedReports();
  }

    async function handleOpenReport(reportId: number) {
    if (busy) {
      return;
    }

    setError("");
    setNotice("");
    setOperation("loading");

    try {
      const saved = await api<SavedReport>(
        `/reports/${reportId}`,
      );

      setActiveReport(saved.report);
      setSavedReportId(saved.id);
      setGenerated(null);
      setRepositoryUrl(saved.repository_url);
      setTab("onboarding");

    } catch (error) {
      showError(error);

    } finally {
      setOperation(null);
    }
  }


  async function handleDeleteReport(reportId: number) {
    if (busy) {
      return;
    }

    const confirmed = window.confirm(
      "Permanently delete this saved report?",
    );

    if (!confirmed) {
      return;
    }

    setError("");
    setNotice("");
    setOperation("deleting");

    try {
      await api(`/reports/${reportId}`, {
        method: "DELETE",
      });

      setSavedReports((previous) =>
        previous.filter(
          (report) => report.id !== reportId,
        ),
      );

      if (savedReportId === reportId) {
        setActiveReport(null);
        setSavedReportId(null);
        setGenerated(null);
      }

      setNotice("Report deleted successfully.");

    } catch (error) {
      showError(error);

    } finally {
      setOperation(null);
    }
  }

    return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">

      {/* Dashboard navigation */}

      <nav className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">

        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setTab("onboarding");
            setError("");
            setNotice("");
          }}
          className={`dashboard-tab ${
            tab === "onboarding"
              ? "dashboard-tab-active"
              : ""
          }`}
        >
          <Compass size={17} />
          Developer onboarding
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={openSavedTab}
          className={`dashboard-tab ${
            tab === "saved"
              ? "dashboard-tab-active"
              : ""
          }`}
        >
          <Bookmark size={17} />
          Saved reports
        </button>

      </nav>


      {/* Error notification */}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300"
        >
          <AlertCircle
            size={18}
            className="shrink-0"
          />
          {error}
        </div>
      )}


      {/* Success notification */}

      {notice && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-300"
        >
          <Check size={18} />
          {notice}
        </div>
      )}

            {tab === "onboarding" && (
        <div className="space-y-6">

          {/* Repository input */}

          <section className="panel">
            <h1 className="text-2xl font-semibold text-white">
              Understand a new codebase
            </h1>

            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Generate a developer onboarding report
              for a public GitHub repository, including
              its technology stack, important files,
              dependencies and AI-generated overview.
            </p>

            <form
              onSubmit={handleGenerate}
              className="mt-5 space-y-3"
            >
              <label
                htmlFor="repository-url"
                className="block text-sm font-medium text-slate-300"
              >
                GitHub repository URL
              </label>

              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">

                  <GitFork
                    size={18}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
                  />

                  <input
                    id="repository-url"
                    type="url"
                    value={repositoryUrl}
                    onChange={(event) =>
                      setRepositoryUrl(event.target.value)
                    }
                    placeholder="https://github.com/owner/repository"
                    maxLength={500}
                    required
                    disabled={busy}
                    className="field w-full pl-10"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy || !repositoryUrl.trim()}
                  className="primary-button flex items-center justify-center gap-2"
                >
                  {operation === "generating" ? (
                    <>
                      <LoaderCircle
                        size={17}
                        className="animate-spin"
                      />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Compass size={17} />
                      Generate report
                    </>
                  )}
                </button>
              </div>

              <p className="text-xs text-slate-500">
                Public GitHub repositories only.
                Generation time depends on repository size
                and inference latency.
              </p>
            </form>
          </section>


          {/* Generation loading state */}

          {operation === "generating" && (
            <section
              role="status"
              className="panel flex flex-col items-center py-10 text-center"
            >
              <LoaderCircle
                size={34}
                className="animate-spin text-blue-400"
              />

              <h2 className="mt-4 font-medium text-white">
                Generating onboarding report
              </h2>

              <p className="mt-2 text-sm text-slate-400">
                Retrieving repository information and
                generating an AI overview.
              </p>

              <p className="mt-4 font-mono text-xl text-blue-400">
                {elapsed.toFixed(1)}s
              </p>
            </section>
          )}

                    {/* Generated or retrieved report */}

          {activeReport && operation !== "generating" && (
            <div className="space-y-4">

              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-slate-100">
                  Onboarding report
                </h2>

                <button
                  type="button"
                  onClick={handleSave}
                  disabled={
                    busy ||
                    !generated ||
                    savedReportId !== null
                  }
                  className="secondary-button"
                >
                  {operation === "saving" ? (
                    <>
                      <LoaderCircle
                        size={16}
                        className="animate-spin"
                      />
                      Saving...
                    </>
                  ) : savedReportId !== null ? (
                    <>
                      <Check size={16} />
                      Saved
                    </>
                  ) : (
                    <>
                      <Bookmark size={16} />
                      Save report
                    </>
                  )}
                </button>
              </div>

              <OnboardingReport report={activeReport} />
            </div>
          )}


          {/* Empty dashboard */}

          {!activeReport && !busy && (
            <div className="rounded-xl border border-dashed border-slate-800 py-12 text-center">
              <Compass
                size={36}
                className="mx-auto text-slate-600"
              />

              <h2 className="mt-4 font-medium text-slate-300">
                Your next repository awaits
              </h2>

              <p className="mt-2 text-sm text-slate-500">
                Enter a repository URL above to begin.
              </p>
            </div>
          )}

        </div>
      )}

            {tab === "saved" && (
        <section className="panel">

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-semibold text-white">
                Saved reports
              </h1>

              <p className="mt-1 text-sm text-slate-400">
                Revisit your previously generated
                repository onboarding reports.
              </p>
            </div>

            <button
              type="button"
              onClick={loadSavedReports}
              disabled={busy}
              className="secondary-button"
            >
              <RefreshCw
                size={15}
                className={
                  operation === "loading"
                    ? "animate-spin"
                    : ""
                }
              />
              Refresh
            </button>
          </div>


          {operation === "loading" && (
            <div
              role="status"
              className="flex items-center justify-center gap-3 py-8 text-sm text-slate-400"
            >
              <LoaderCircle
                size={18}
                className="animate-spin"
              />
              Loading reports...
            </div>
          )}


          {savedReports.length === 0 && !busy && !error && (
            <div className="py-12 text-center">
              <Bookmark
                size={32}
                className="mx-auto text-slate-600"
              />

              <p className="mt-3 text-slate-400">
                You haven't saved any reports yet.
              </p>
            </div>
          )}


          <div className="mt-5 divide-y divide-slate-800">
            {savedReports.map((report) => (
              <div
                key={report.id}
                className="flex flex-wrap items-center gap-3 py-4"
              >
                <div className="rounded-lg bg-slate-800 p-3">
                  <GitFork
                    size={22}
                    className="text-slate-300"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      handleOpenReport(report.id)
                    }
                    className="break-all text-left font-medium text-blue-300 hover:underline"
                  >
                    {report.repository_url.replace(
                      "https://github.com/",
                      "",
                    )}
                  </button>

                  <p className="mt-1 text-xs text-slate-400">
                    Saved{" "}
                    {new Date(
                      report.created_at,
                    ).toLocaleString()}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    handleOpenReport(report.id)
                  }
                  disabled={busy}
                  className="secondary-button"
                >
                  Open
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleDeleteReport(report.id)
                  }
                  disabled={busy}
                  aria-label={`Delete report ${report.id}`}
                  className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-red-500/10 hover:text-red-400 disabled:opacity-50"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            ))}
          </div>

        </section>
      )}

    </main>
  );
}