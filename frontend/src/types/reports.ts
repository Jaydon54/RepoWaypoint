export interface RepositoryMetadata {
  name: string;
  owner: string;
  full_name: string;
  url: string;
  description: string | null;
  default_branch: string;
  stars: number;
  forks: number;
  size_kb: number;
  primary_language: string | null;
  created_at: string;
  updated_at: string;
  archived: boolean;
}

export interface RepositoryStatistics {
  file_count: number;
  directory_count: number;
  total_file_bytes: number;
  total_file_size_kb: number;
  total_tree_entries: number;
}

export interface ImportantFile {
  path: string;
  reason: string;
  score: number;
}

export interface DirectoryEntry {
  path: string;
  type: "tree" | "blob";
}

export interface InferencePerformance {
  processing_seconds: number;
  inference_seconds: number;
  total_seconds: number;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  effective_tokens_per_second: number;
}

export interface OnboardingReport {
  report_version: number;
  report_type: string;
  generated_at: string;

  repository: RepositoryMetadata;
  commit_sha: string;

  statistics: RepositoryStatistics;
  languages: Record<string, number>;
  technologies: string[];
  dependencies: Record<string, string[]>;

  directory_overview: {
    entries: DirectoryEntry[];
    truncated: boolean;
  };

  reading_order: ImportantFile[];
  setup_instructions: string;

  ai: {
    overview: string;
    model: string;
    finish_reason: string | null;
  };

  performance: InferencePerformance;
  warnings: string[];
}

export interface GeneratedReport {
  report: OnboardingReport;
  signature: string;
}

export interface SavedReportSummary {
  id: number;
  repository_url: string;
  created_at: string;
}

export interface SavedReport extends SavedReportSummary {
  report: OnboardingReport;
}