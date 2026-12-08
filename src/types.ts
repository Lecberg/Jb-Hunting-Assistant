export type TabId = "studio" | "kit" | "tracker";
export type KitSubTabId = "analysis" | "resume" | "cover" | "email";

export interface JobInfo {
  title?: string;
  company?: string;
  location?: string;
}

export interface FitAnalysis {
  overallScore?: number;
  fitSummary?: string;
  strongMatches?: string[];
  gaps?: string[];
  applicationStrategy?: string;
}

export interface ResumeSuggestion {
  section?: string;
  problem?: string;
  suggestedRevision?: string;
  reason?: string;
}

export interface GeneratedDocument {
  subject?: string;
  body?: string;
}

export interface ApplicationKitData {
  job?: JobInfo;
  fitAnalysis?: FitAnalysis;
  resumeSuggestions?: ResumeSuggestion[];
  coverLetter?: GeneratedDocument;
  applicationEmail?: GeneratedDocument;
}

export interface CompanyResearchResult {
  title?: string;
  url?: string;
  snippet?: string;
}

export interface CompanyResearch {
  provider?: string;
  query?: string;
  warning?: string | null;
  results?: CompanyResearchResult[];
}

export interface ApplicationSource {
  type?: string;
  url?: string | null;
  companyName?: string | null;
  jobCharacters?: number;
}

export interface ResumeMeta {
  filename?: string;
  contentType?: string;
  extractedCharacters?: number;
}

export interface ApplicationKitPayload {
  kit: ApplicationKitData;
  source?: ApplicationSource | null;
  resume?: ResumeMeta | null;
  companyResearch?: CompanyResearch | null;
}

export interface SavedKitRecord extends ApplicationKitPayload {
  id: string;
  savedAt: string;
  status: string;
}
