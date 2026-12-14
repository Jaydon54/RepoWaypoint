import type { ReactNode } from "react";

import {
  Activity,
  AlertTriangle,
  BookOpen,
  Code2,
  ExternalLink,
  Folder,
  GitBranch,
  GitFork,
  Package,
  Sparkles,
  Star,
  Terminal,
} from "lucide-react";

import { formatFileSize, formatPercentage } from "../utils/format";
import RepositoryTree from "./RepositoryTree";
import MarkdownContent from "./MarkdownContent";

import type {
  OnboardingReport as ReportData,
} from "../types/reports";


interface Props {
  report: ReportData;
}


function Section({
  title,
  icon,
  children,
  defaultOpen = true,
}: {
  title: string;
  icon: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  return (
    <details className="panel report-section" open={defaultOpen}>
      <summary className="report-section-heading">
        <span className="flex items-center gap-2">
          {icon}
          {title}
        </span>
      </summary>

      <div className="mt-4">
        {children}
      </div>
    </details>
  );
}


function Stat({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div className="report-stat">
      <p className="text-xs text-slate-400">
        {label}
      </p>

      <p className="mt-1 text-xl font-semibold text-slate-100">
        {value}
      </p>
    </div>
  );
}


function formatNumber(value: number) {
  return value.toLocaleString();
}


function repositoryFileUrl(
  report: ReportData,
  path: string,
  directory = false,
) {
  const encodedPath = path
    .split("/")
    .map(encodeURIComponent)
    .join("/");

  const type = directory ? "tree" : "blob";

  return `${report.repository.url}/${type}/${encodeURIComponent(
    report.commit_sha,
  )}/${encodedPath}`;
}

export default function OnboardingReport({
  report,
}: Props) {
  const repository = report.repository;
  const statistics = report.statistics;
  const performance = report.performance;

  const languages = Object.entries(
    report.languages,
  ).sort((a, b) => b[1] - a[1]);

  const processingShare =
  performance.total_seconds > 0
    ? Math.min(
        100,
        Math.max(
          0,
          (performance.processing_seconds /
            performance.total_seconds) * 100,
        ),
      )
    : 0;

const inferenceShare =
  performance.total_seconds > 0
    ? Math.min(
        100 - processingShare,
        Math.max(
          0,
          (performance.inference_seconds /
            performance.total_seconds) * 100,
        ),
      )
    : 0;

  return (
    <article className="space-y-5">

      {/* Repository header */}

      <section className="panel">
        <p className="text-xs font-medium uppercase tracking-wider text-blue-400">
          Developer onboarding report
        </p>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
          <h2 className="break-all text-2xl font-semibold text-white">
            {repository.full_name}
          </h2>

          <a
            href={repository.url}
            target="_blank"
            rel="noopener noreferrer"
            className="secondary-button"
          >
            <GitFork size={16} />
            View repository
            <ExternalLink size={14} />
          </a>
        </div>

        <p className="mt-3 text-slate-300">
          {repository.description ||
            "No repository description provided."}
        </p>

        <div className="mt-4 flex flex-wrap gap-4 text-sm text-slate-400">
          <span className="flex items-center gap-2">
            <Star size={15} />
            {formatNumber(repository.stars)}{" "}
            {repository.stars === 1 ? "star" : "stars"}
          </span>

          <span className="flex items-center gap-2">
            <GitBranch size={15} />
            {repository.default_branch}
          </span>

          <span>
            Commit: {report.commit_sha.slice(0, 7)}
          </span>

          <span>
            {new Date(report.generated_at).toLocaleString()}
          </span>
        </div>

        {repository.archived && (
          <p className="mt-3 text-sm text-amber-300">
            This repository is archived.
          </p>
        )}
      </section>


      {/* Repository statistics */}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat
          label="Files"
          value={formatNumber(statistics.file_count)}
        />

        <Stat
          label="Directories"
          value={formatNumber(statistics.directory_count)}
        />

        <Stat
          label="File size"
          value={formatFileSize(statistics.total_file_bytes)}
        />

        <Stat
          label="Technologies"
          value={report.technologies.length}
        />
      </div>
      
      {/* Technologies */}

      <Section
        title="Detected technologies"
        icon={<Code2 size={18} />}
      >
        {report.technologies.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {report.technologies.map((technology) => (
              <span
                key={technology}
                className="technology-tag"
              >
                {technology}
              </span>
            ))}
            <p className="mt-3 text-xs text-slate-500">
            Detected from repository file names and dependency
            manifests using rule-based analysis.
            </p>
          </div>
        ) : (
          <p className="text-sm text-slate-400">
            No technologies detected.
          </p>
        )}
      </Section>

      {/* AI-assisted project summary */}

    <Section
        title="AI-assisted project summary"
        icon={
            <Sparkles
            size={18}
            className="text-blue-400"
            />
        }
        >
        <MarkdownContent
            content={report.ai.overview}
        />

        <div className="mt-4 border-t border-slate-800 pt-3">
            <p className="text-xs font-medium text-slate-400">
            Experimental AI-generated summary
            </p>

            <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Generated from repository metadata and
            documentation using {report.ai.model}.
            This summary may contain unsupported claims.
            Refer to the extracted repository information
            and source documentation for verification.
            </p>
        </div>
    </Section>


      {/* Warnings */}

      {report.warnings.length > 0 && (
        <section className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
          <h3 className="flex items-center gap-2 font-medium text-amber-300">
            <AlertTriangle size={18} />
            Report limitations
          </h3>

          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-300">
            {report.warnings.map((warning, index) => (
              <li key={index}>
                {warning}
              </li>
            ))}
          </ul>
        </section>
      )}

            {/* Recommended reading order */}

      <Section
        title="Recommended reading order"
        icon={<BookOpen size={18} />}
      >
        {report.reading_order.length > 0 ? (
          <div className="divide-y divide-slate-800">
            {report.reading_order.map((file, index) => (
              <div
                key={file.path}
                className="flex items-start gap-4 py-3"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-blue-500/10 text-sm text-blue-400">
                  {index + 1}
                </span>

                <div className="min-w-0 flex-1">
                  <a
                    href={repositoryFileUrl(report, file.path)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="break-all font-mono text-sm text-blue-300 hover:underline"
                  >
                    {file.path}
                  </a>

                  <p className="mt-1 text-xs text-slate-400">
                    {file.reason}
                  </p>
                </div>

                <ExternalLink
                  size={14}
                  className="mt-1 shrink-0 text-slate-500"
                />
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-400">
            No important files were identified.
          </p>
        )}

        <p className="mt-3 text-xs text-slate-500">
          Recommendations are based on file names,
          locations and heuristic importance scores.
        </p>
      </Section>

      {/* Language distribution */}

      <Section
        title="Language distribution"
        icon={<Code2 size={18} />}
      >
        {languages.length > 0 ? (
          <div className="space-y-4">
            {languages.map(([language, percentage]) => (
              <div key={language}>
                <div className="mb-2 flex justify-between gap-3 text-sm">
                  <span>{language}</span>

                  <span className="text-slate-400">
                    {formatPercentage(percentage)}
                  </span>
                </div>

                <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-blue-500"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(0, percentage),
                      )}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-400">
            No programming language statistics are available.
          </p>
        )}

        <p className="mt-4 text-xs text-slate-500">
          Based on GitHub's repository language statistics.
        </p>
      </Section>


      {/* Directory overview */}

      <Section
        title="Repository structure"
        icon={<Folder size={18} />}
        >
        <RepositoryTree
            key={`${repository.full_name}:${report.commit_sha}:${report.generated_at}`}
            entries={report.directory_overview.entries}
            truncated={report.directory_overview.truncated}
            repositoryUrl={repository.url}
            commitSha={report.commit_sha}
        />
        </Section>

      {/* Setup instructions */}

      <Section
        title="Documented setup instructions"
        icon={<Terminal size={18} />}
      >
        {report.setup_instructions ? (
            <div className="max-h-[32rem] overflow-auto">
                <MarkdownContent
                content={report.setup_instructions}
                />
            </div>
            ) : (
            <p className="text-sm text-slate-400">
                No setup instructions were identified in
                the repository README.
            </p>
            )}

        <p className="mt-3 text-xs text-slate-500">
          Extracted from repository documentation,
          not generated by AI. Review commands before running them.
        </p>
      </Section>

        {/* Dependencies */}

      <Section
        title="Dependencies"
        icon={<Package size={18} />}
        defaultOpen={false}
      >
        {Object.keys(report.dependencies).length > 0 ? (
          <div className="space-y-4">
            {Object.entries(report.dependencies).map(
              ([path, packages]) => (
                <div
                  key={path}
                  className="rounded-lg border border-slate-800 p-3"
                >
                  <a
                    href={repositoryFileUrl(report, path)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="break-all font-mono text-sm text-blue-300 hover:underline"
                  >
                    {path}
                  </a>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {packages.length > 0 ? (
                      packages.map((dependency) => (
                        <span
                          key={dependency}
                          className="technology-tag"
                        >
                          {dependency}
                        </span>
                      ))
                    ) : (
                      <span className="text-sm text-slate-400">
                        No dependencies extracted.
                      </span>
                    )}
                  </div>
                </div>
              ),
            )}
          </div>
        ) : (
          <p className="text-sm text-slate-400">
            No supported dependency manifests were found.
          </p>
        )}
      </Section>


      {/* Performance */}

      <Section
        title="Generation performance"
        icon={<Activity size={18} />}
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Stat
            label="Repository processing"
            value={`${performance.processing_seconds.toFixed(2)}s`}
          />

          <Stat
            label="AI inference"
            value={`${performance.inference_seconds.toFixed(2)}s`}
          />

          <Stat
            label="Total generation"
            value={`${performance.total_seconds.toFixed(2)}s`}
          />

          <Stat
            label="Input tokens"
            value={performance.prompt_tokens}
          />

          <Stat
            label="Output tokens"
            value={performance.completion_tokens}
          />

          <Stat
            label="Effective throughput"
            value={`${performance.effective_tokens_per_second.toFixed(2)} tok/s`}
          />
        </div>

        <div className="mt-5 space-y-3">
            <p className="text-sm font-medium text-slate-300">
                Generation time breakdown
            </p>

            <div className="flex h-3 overflow-hidden rounded-full bg-slate-800">
                <div
                className="bg-slate-500"
                style={{ width: `${processingShare}%` }}
                title="Repository processing"
                />

                <div
                className="bg-blue-500"
                style={{ width: `${inferenceShare}%` }}
                title="AI inference"
                />
            </div>

            <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-400">
                <span className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-sm bg-slate-500" />
                Processing ({processingShare.toFixed(1)}%)
                </span>

                <span className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-sm bg-blue-500" />
                Inference ({inferenceShare.toFixed(1)}%)
                </span>
            </div>
        </div>

        <div className="mt-4 space-y-1 break-all text-xs text-slate-400">
          <p>Model: {report.ai.model}</p>
          <p>Finish reason: {report.ai.finish_reason || "Unknown"}</p>
        </div>
      </Section>

    </article>
  );
}
