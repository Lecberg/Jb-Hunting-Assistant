import {
  Bookmark02Icon,
  Building03Icon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  Copy01Icon,
  Delete02Icon,
  File01Icon,
  Link01Icon,
  SparklesIcon,
  Upload04Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { AmbientBackdrop } from "@/components/BackdropStage";
import {
  GLASS_CSS,
  GlassActionButton,
  GlassButton,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupSeparator,
  GlassStyles,
  GlassTabs,
  followGlass,
} from "@/components/liquid-glass";
import { Switch } from "@/components/liquid-glass/controls/Switch";
import { GlassInput, GlassInputError } from "@/components/liquid-glass/glass-input";
import { GlassSelect } from "@/components/liquid-glass/glass-select";
import { GlassToaster, toast } from "@/components/liquid-glass/glass-toast";
import { DEMO_KIT_PAYLOAD } from "@/demoData";
import type {
  ApplicationKitPayload,
  KitSubTabId,
  SavedKitRecord,
  TabId,
} from "@/types";

const SAVED_KITS_STORAGE_KEY = "careerpilot.savedKits.v1";
const SAVED_KITS_MAX = 30;
const THEME_STORAGE_KEY = "careerpilot.theme";
const FIT_RING_CIRCUMFERENCE = 2 * Math.PI * 52;

const PROGRESS_STAGES = [
  { label: "Reading resume", target: 18 },
  { label: "Parsing job post", target: 36 },
  { label: "Researching company", target: 58 },
  { label: "Scoring fit against role", target: 78 },
  { label: "Writing cover letter & email", target: 92 },
] as const;

const WRITING_TONE_OPTIONS = [
  { value: "Bold Professional", label: "Bold Professional" },
  { value: "Warm Storytelling", label: "Warm Storytelling" },
  { value: "Formal Executive", label: "Formal Executive" },
];

const KIT_SUB_TABS: readonly {
  value: KitSubTabId;
  label: string;
  shortLabel: string;
}[] = [
  { value: "analysis", label: "Analysis", shortLabel: "Analysis" },
  { value: "resume", label: "Resume Suggestions", shortLabel: "Resume" },
  { value: "cover", label: "Cover Letter", shortLabel: "Cover" },
  { value: "email", label: "Email", shortLabel: "Email" },
];

const COMPACT_VIEWPORT_QUERY = "(max-width: 639px)";

function subscribeCompactViewport(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const media = window.matchMedia(COMPACT_VIEWPORT_QUERY);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function getCompactViewportSnapshot() {
  if (typeof window === "undefined") return false;
  return window.matchMedia(COMPACT_VIEWPORT_QUERY).matches;
}

function useIsCompactViewport(): boolean {
  return useSyncExternalStore(
    subscribeCompactViewport,
    getCompactViewportSnapshot,
    () => false,
  );
}

const TAB_COPY: Record<TabId, { title: string; description: string }> = {
  studio: {
    title: "Turn one job post into a sharper application",
    description:
      "Upload a resume, paste the role, and let AI produce fit analysis, resume revisions, a dedicated cover letter, and a recruiter-ready email.",
  },
  kit: {
    title: "Review the generated application kit",
    description:
      "Move between analysis, resume revisions, cover letter, and email without losing the target role context.",
  },
  tracker: {
    title: "Track saved application kits",
    description:
      "Keep generated application materials together for follow-up and final review.",
  },
};

const FIT_VERDICTS = {
  strong: "Strong fit",
  stretch: "Stretch fit",
  long: "Long shot",
} as const;

function scoreBand(score: number): keyof typeof FIT_VERDICTS {
  if (score >= 75) return "strong";
  if (score >= 50) return "stretch";
  return "long";
}

function safeHttpUrl(value?: string | null): string {
  return /^https?:\/\//i.test(String(value || "")) ? String(value) : "";
}

function readSavedKits(): SavedKitRecord[] {
  try {
    const parsed = JSON.parse(
      localStorage.getItem(SAVED_KITS_STORAGE_KEY) || "[]",
    );
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeSavedKits(kits: SavedKitRecord[]): boolean {
  try {
    localStorage.setItem(SAVED_KITS_STORAGE_KEY, JSON.stringify(kits));
    return true;
  } catch {
    toast.error("Browser storage is full", {
      description: "Older saved kits could not be kept.",
    });
    return false;
  }
}

function splitParagraphs(value?: string): string[] {
  return String(value || "")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
}

function isValidOptionalUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function readInitialDark(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.classList.contains("dark");
}

function FitScoreRing({
  score,
  deterministic,
}: {
  score: number;
  deterministic: boolean;
}) {
  const safeScore = Math.max(0, Math.min(100, Math.round(Number(score) || 0)));
  const band = scoreBand(safeScore);
  const [displayedScore, setDisplayedScore] = useState(
    deterministic ? safeScore : 0,
  );
  const [ringOffset, setRingOffset] = useState(
    deterministic
      ? FIT_RING_CIRCUMFERENCE * (1 - safeScore / 100)
      : FIT_RING_CIRCUMFERENCE,
  );

  useEffect(() => {
    if (deterministic) {
      setDisplayedScore(safeScore);
      setRingOffset(FIT_RING_CIRCUMFERENCE * (1 - safeScore / 100));
      return;
    }

    setDisplayedScore(0);
    setRingOffset(FIT_RING_CIRCUMFERENCE);

    const start = performance.now();
    const duration = 900;
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayedScore(Math.round(safeScore * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    const settleOffset = window.setTimeout(() => {
      setRingOffset(FIT_RING_CIRCUMFERENCE * (1 - safeScore / 100));
    }, 40);
    const guaranteeNumber = window.setTimeout(() => {
      setDisplayedScore(safeScore);
    }, duration + 150);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(settleOffset);
      window.clearTimeout(guaranteeNumber);
    };
  }, [safeScore, deterministic]);

  const bandColors =
    band === "strong"
      ? {
          stroke: "#10835c",
          darkStroke: "#3fd39a",
          pill: "border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:border-emerald-400/35 dark:bg-emerald-400/15 dark:text-emerald-300",
        }
      : band === "stretch"
        ? {
            stroke: "#9a6700",
            darkStroke: "#e8b64c",
            pill: "border-amber-500/35 bg-amber-500/12 text-amber-800 dark:border-amber-400/35 dark:bg-amber-400/15 dark:text-amber-300",
          }
        : {
            stroke: "#c2410c",
            darkStroke: "#ff9066",
            pill: "border-orange-500/35 bg-orange-500/12 text-orange-800 dark:border-orange-400/35 dark:bg-orange-400/15 dark:text-orange-300",
          };

  return (
    <div className="grid justify-items-center gap-2">
      <div
        className="relative size-28"
        role="img"
        aria-label={`Overall fit score ${safeScore} out of 100`}
      >
        <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden>
          <circle
            cx="60"
            cy="60"
            r="52"
            fill="none"
            strokeWidth="10"
            className="stroke-slate-400/25 dark:stroke-white/15"
          />
          <circle
            cx="60"
            cy="60"
            r="52"
            fill="none"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={FIT_RING_CIRCUMFERENCE}
            strokeDashoffset={ringOffset}
            style={{
              stroke: `var(--fit-ring-stroke, ${bandColors.stroke})`,
              transition: deterministic
                ? "none"
                : "stroke-dashoffset 900ms cubic-bezier(0.22, 0.8, 0.36, 1)",
            }}
            className={
              band === "strong"
                ? "[--fit-ring-stroke:#10835c] dark:[--fit-ring-stroke:#3fd39a]"
                : band === "stretch"
                  ? "[--fit-ring-stroke:#9a6700] dark:[--fit-ring-stroke:#e8b64c]"
                  : "[--fit-ring-stroke:#c2410c] dark:[--fit-ring-stroke:#ff9066]"
            }
          />
        </svg>
        <div className="absolute inset-0 grid place-items-center content-center">
          <strong className="font-mono text-[1.72rem] leading-none font-semibold text-slate-900 tabular-nums dark:text-slate-50">
            {displayedScore}
          </strong>
          <span className="mt-1 font-mono text-[11px] font-medium text-slate-500 dark:text-slate-400">
            /100
          </span>
        </div>
      </div>
      <span
        className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${bandColors.pill}`}
      >
        {FIT_VERDICTS[band]}
      </span>
    </div>
  );
}

export function App() {
  const isDemoMode =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("demo") === "kit";

  const isCompactViewport = useIsCompactViewport();
  const [isDark, setIsDark] = useState<boolean>(readInitialDark);
  const [activeTab, setActiveTab] = useState<TabId>(
    isDemoMode ? "kit" : "studio",
  );
  const [activeKitTab, setActiveKitTab] = useState<KitSubTabId>("analysis");

  // Studio form state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const studioSectionRef = useRef<HTMLElement>(null);
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [resumeNote, setResumeNote] = useState(
    "Choose a resume before generating the application kit.",
  );
  const [jobUrl, setJobUrl] = useState("");
  const [jobUrlInvalid, setJobUrlInvalid] = useState(false);
  const [urlErrorShown, setUrlErrorShown] = useState(false);
  const [urlErrorTick, setUrlErrorTick] = useState(0);
  const [companyName, setCompanyName] = useState("");
  const [jobText, setJobText] = useState("");
  const [writingTone, setWritingTone] = useState("Bold Professional");

  // Generation progress & action button state
  const [isGenerating, setIsGenerating] = useState(false);
  const [showProgress, setShowProgress] = useState(false);
  const [progressValue, setProgressValue] = useState(0);
  const [progressLabel, setProgressLabel] = useState("Preparing analysis...");
  const [progressStageIndex, setProgressStageIndex] = useState(0);
  const [progressAllDone, setProgressAllDone] = useState(false);
  const [manualPasteWarning, setManualPasteWarning] = useState(false);
  const [actionResetKey, setActionResetKey] = useState(0);
  const [actionError, setActionError] = useState("");

  // Kit & saved tracker state
  const [activeKitPayload, setActiveKitPayload] =
    useState<ApplicationKitPayload | null>(isDemoMode ? DEMO_KIT_PAYLOAD : null);
  const [savedKits, setSavedKits] = useState<SavedKitRecord[]>(() =>
    readSavedKits(),
  );
  const [copiedSource, setCopiedSource] = useState<"cover" | "email" | null>(
    null,
  );

  const progressTimerRef = useRef<number | null>(null);
  const progressValueRef = useRef(0);
  const progressStageRef = useRef(0);

  // Follow system color-scheme changes unless the user explicitly toggled theme.
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onSystemChange = (event: MediaQueryListEvent) => {
      try {
        if (localStorage.getItem(THEME_STORAGE_KEY)) return;
      } catch {
        // Ignore storage access errors
      }
      document.documentElement.classList.toggle("dark", event.matches);
      document.documentElement.style.colorScheme = event.matches
        ? "dark"
        : "light";
      setIsDark(event.matches);
    };
    media.addEventListener("change", onSystemChange);
    return () => media.removeEventListener("change", onSystemChange);
  }, []);

  const toggleTheme = (nextDark: boolean) => {
    setIsDark(nextDark);
    document.documentElement.classList.toggle("dark", nextDark);
    document.documentElement.style.colorScheme = nextDark ? "dark" : "light";
    try {
      localStorage.setItem(THEME_STORAGE_KEY, nextDark ? "dark" : "light");
    } catch {
      // Ignore storage errors
    }
  };

  useLayoutEffect(() => {
    if (studioSectionRef.current) followGlass(studioSectionRef.current);
  }, [urlErrorShown, showProgress, manualPasteWarning]);

  useEffect(() => {
    return () => {
      if (progressTimerRef.current) {
        window.clearInterval(progressTimerRef.current);
      }
    };
  }, []);

  const startProgress = () => {
    if (progressTimerRef.current) {
      window.clearInterval(progressTimerRef.current);
    }
    progressStageRef.current = 0;
    progressValueRef.current = 4;
    setProgressStageIndex(0);
    setProgressAllDone(false);
    setProgressValue(4);
    setProgressLabel(`${PROGRESS_STAGES[0].label}...`);
    setShowProgress(true);

    progressTimerRef.current = window.setInterval(() => {
      const stage =
        PROGRESS_STAGES[progressStageRef.current] || PROGRESS_STAGES.at(-1)!;
      if (progressValueRef.current < stage.target) {
        const next = Math.min(
          100,
          progressValueRef.current +
            Math.max(1, Math.round((stage.target - progressValueRef.current) / 5)),
        );
        progressValueRef.current = next;
        setProgressValue(next);
        setProgressLabel(`${stage.label}...`);
        return;
      }
      if (progressStageRef.current < PROGRESS_STAGES.length - 1) {
        progressStageRef.current += 1;
        const nextStage = PROGRESS_STAGES[progressStageRef.current];
        const nextVal = Math.min(100, progressValueRef.current + 1);
        progressValueRef.current = nextVal;
        setProgressStageIndex(progressStageRef.current);
        setProgressValue(nextVal);
        setProgressLabel(`${nextStage.label}...`);
      }
    }, 520);
  };

  const finishProgress = () => {
    if (progressTimerRef.current) {
      window.clearInterval(progressTimerRef.current);
      progressTimerRef.current = null;
    }
    setProgressAllDone(true);
    setProgressStageIndex(PROGRESS_STAGES.length);
    progressValueRef.current = 100;
    setProgressValue(100);
    setProgressLabel("Application kit ready.");
    window.setTimeout(() => {
      setShowProgress(false);
    }, 900);
  };

  const failProgress = (message: string) => {
    if (progressTimerRef.current) {
      window.clearInterval(progressTimerRef.current);
      progressTimerRef.current = null;
    }
    setProgressValue((prev) => prev || 100);
    setProgressLabel(message || "Generation stopped.");
  };

  const bumpResetIfCompleted = () => {
    if (activeKitPayload && !isGenerating) {
      setActionResetKey((k) => k + 1);
    }
  };

  const handleFileChange = (file: File | null) => {
    setResumeFile(file);
    setResumeNote(
      file
        ? "Ready. Add a job URL or paste the job content."
        : "Choose a resume before generating the application kit.",
    );
    bumpResetIfCompleted();
  };

  const clearResumeFile = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    handleFileChange(null);
  };

  const runGenerateKit = async () => {
    const trimmedUrl = jobUrl.trim();
    const trimmedCompany = companyName.trim();
    const trimmedJobText = jobText.trim();

    if (!resumeFile) {
      setResumeNote(
        "A resume is required before generating an application kit.",
      );
      setActionError("Upload a resume first");
      toast.warning("Upload a resume first", {
        description: "Choose a PDF, DOCX, or TXT resume before generating.",
      });
      throw new Error("Upload a resume first.");
    }

    if (trimmedUrl && !isValidOptionalUrl(trimmedUrl)) {
      if (jobUrlInvalid) {
        setUrlErrorTick((tick) => tick + 1);
        document
          .getElementById("jobUrlInput")
          ?.dispatchEvent(new Event("invalid"));
      } else {
        setJobUrlInvalid(true);
      }
      setActionError("Fix invalid job URL");
      toast.warning("Invalid job URL", {
        description: "Enter a full URL starting with https:// or http://.",
      });
      throw new Error("Enter a valid job URL.");
    }

    if (!trimmedUrl && !trimmedJobText) {
      setActionError("Add job URL or text");
      toast.warning("Add a job posting", {
        description: "Paste a job URL or the job hiring content.",
      });
      throw new Error("Paste a job URL or hiring content.");
    }

    setJobUrlInvalid(false);
    setActionError("");
    setManualPasteWarning(false);
    setIsGenerating(true);
    setResumeNote(`Using ${resumeFile.name}. Generating application kit...`);
    startProgress();

    const formData = new FormData();
    formData.append("resume", resumeFile);
    formData.append("jobUrl", trimmedUrl);
    formData.append("companyName", trimmedCompany);
    formData.append("jobText", trimmedJobText);
    formData.append("writingTone", writingTone);

    try {
      const response = await fetch("/api/analyze-application", {
        method: "POST",
        body: formData,
      });
      const contentType = response.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        throw new Error(`Request failed (status ${response.status}).`);
      }
      const data = await response.json();
      if (!response.ok) {
        const err = new Error(data.error || "Request failed") as Error & {
          data?: { needsManualPaste?: boolean };
        };
        err.data = data;
        throw err;
      }

      const payload = data as ApplicationKitPayload;
      setActiveKitPayload(payload);
      setResumeNote(
        `Generated from ${payload.resume?.filename || resumeFile.name}. Resume characters extracted: ${payload.resume?.extractedCharacters ?? "—"}.`,
      );
      finishProgress();
      toast.success("Application kit ready", {
        description: payload.kit?.job?.title || "Review your tailored kit.",
      });
    } catch (error) {
      const typed = error as Error & { data?: { needsManualPaste?: boolean } };
      if (typed.data?.needsManualPaste) {
        setManualPasteWarning(true);
      }
      const msg = typed.message || "Generation failed";
      setActionError("Retry generation");
      failProgress(msg);
      toast.error("Could not generate kit", { description: msg });
      throw error;
    } finally {
      setIsGenerating(false);
    }
  };

  const saveCurrentKit = () => {
    if (!activeKitPayload) {
      toast.warning("Generate an application kit before saving.");
      return;
    }

    const savedKit: SavedKitRecord = {
      id: `kit_${Date.now()}`,
      kit: activeKitPayload.kit,
      source: activeKitPayload.source || null,
      resume: activeKitPayload.resume || null,
      companyResearch: activeKitPayload.companyResearch || null,
      savedAt: new Date().toISOString(),
      status: "Generated",
    };

    const nextKits = [savedKit, ...savedKits].slice(0, SAVED_KITS_MAX);
    if (!writeSavedKits(nextKits)) return;
    setSavedKits(nextKits);
    setActiveTab("tracker");
    toast.success("Application kit saved", {
      description: savedKit.kit.job?.title || "Added to Saved Kits",
    });
  };

  const openSavedKit = (savedKit: SavedKitRecord) => {
    if (!savedKit?.kit) {
      toast.error("Saved kit could not be opened.");
      return;
    }
    setActiveKitPayload({
      kit: savedKit.kit,
      source: savedKit.source || null,
      resume: savedKit.resume || null,
      companyResearch: savedKit.companyResearch || null,
    });
    setActiveKitTab("analysis");
    setActiveTab("kit");
    toast("Application kit opened", {
      description: savedKit.kit.job?.title || "Untitled role",
    });
  };

  const deleteSavedKit = (target: SavedKitRecord, index: number) => {
    const previous = savedKits;
    const next = previous.filter((item) => item.id !== target.id);
    if (!writeSavedKits(next)) return;
    setSavedKits(next);

    const roleTitle = target.kit?.job?.title || "Untitled role";
    toast("Saved kit removed", {
      description: roleTitle,
      action: {
        label: "Undo",
        onAction: () => {
          setSavedKits((current) => {
            if (current.some((item) => item.id === target.id)) return current;
            const restored = [...current];
            restored.splice(Math.min(index, restored.length), 0, target);
            const bounded = restored.slice(0, SAVED_KITS_MAX);
            writeSavedKits(bounded);
            return bounded;
          });
        },
      },
    });
  };

  const copyDocument = async (source: "cover" | "email") => {
    if (!activeKitPayload) {
      toast.warning("Generate an application kit first.");
      return;
    }
    const doc =
      source === "cover"
        ? activeKitPayload.kit.coverLetter
        : activeKitPayload.kit.applicationEmail;
    const subject =
      doc?.subject ||
      (source === "cover" ? "Cover letter" : "Application email");
    const body = doc?.body || "";
    const text = `${subject}\n\n${body}`.trim();

    try {
      await navigator.clipboard.writeText(text);
      setCopiedSource(source);
      toast.success("Copied to clipboard", {
        description:
          source === "cover"
            ? "Dedicated cover letter copied."
            : "Application email copied.",
      });
      window.setTimeout(() => {
        setCopiedSource((current) => (current === source ? null : current));
      }, 1600);
    } catch {
      toast.error("Copy failed", {
        description: "Select and copy the text manually.",
      });
    }
  };

  const currentTabCopy = TAB_COPY[activeTab];
  const kitJob = activeKitPayload?.kit?.job || {};
  const kitFit = activeKitPayload?.kit?.fitAnalysis || {};
  const strongMatches = Array.isArray(kitFit.strongMatches)
    ? kitFit.strongMatches.filter(Boolean)
    : [];
  const gaps = Array.isArray(kitFit.gaps)
    ? kitFit.gaps.filter(Boolean)
    : [];
  const suggestions = Array.isArray(activeKitPayload?.kit?.resumeSuggestions)
    ? activeKitPayload!.kit.resumeSuggestions!
    : [];
  const researchResults = Array.isArray(
    activeKitPayload?.companyResearch?.results,
  )
    ? activeKitPayload!.companyResearch!.results!
    : [];
  const researchWarning = activeKitPayload?.companyResearch?.warning;
  const researchQuery = activeKitPayload?.companyResearch?.query;

  return (
    <div className="min-h-dvh text-slate-900 dark:text-slate-100">
      <style id="liquid-glass-permanent">{GLASS_CSS}</style>
      <GlassStyles />
      <AmbientBackdrop />

      {/* Top Navigation Shell */}
      <header className="sticky top-0 z-30 overflow-x-clip border-b border-slate-200 bg-[#f6f8fd] [--glass-surface:#f6f8fd] dark:border-slate-800 dark:bg-[#0e1426] dark:[--glass-surface:#0e1426]">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 px-4 py-3 sm:px-6 md:h-16 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:gap-y-0 md:py-0">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src="/logo.svg"
              alt=""
              aria-hidden
              className="size-8 shrink-0 rounded-lg shadow-sm"
            />
            <div className="min-w-0">
              <strong className="block truncate font-display text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                CareerPilot AI
              </strong>
              <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                Application Studio
              </span>
            </div>
          </div>

          <div className="col-span-2 flex justify-center md:col-span-1 md:col-start-2 md:row-start-1">
            <GlassTabs<TabId>
              key={`nav-${isDark ? "dark" : "light"}`}
              aria-label="CareerPilot sections"
              size="md"
              highlightClassName="bg-white shadow-xs dark:bg-[#243252]"
              value={activeTab}
              onValueChange={setActiveTab}
              options={[
                { value: "studio", label: "Studio" },
                { value: "kit", label: "Kit" },
                {
                  value: "tracker",
                  label: savedKits.length
                    ? `Saved (${savedKits.length})`
                    : "Saved",
                },
              ]}
            />
          </div>

          <div className="col-start-2 row-start-1 flex items-center justify-end md:col-start-3">
            <Switch
              size="md"
              label="Dark"
              labelSide="left"
              theme={isDark ? "dark" : "light"}
              checked={isDark}
              onChange={toggleTheme}
              color={isDark ? "#3b82f6" : "#155eef"}
            />
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="mx-auto w-full min-w-0 max-w-5xl px-4 pt-6 pb-36 sm:px-6 sm:pt-8">
        <div className="mb-6 border-b border-slate-200 pb-5 dark:border-slate-800">
          <h1 className="font-display text-xl font-bold tracking-tight text-slate-950 sm:text-2xl dark:text-white">
            {currentTabCopy.title}
          </h1>
          <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {currentTabCopy.description}
          </p>
        </div>

        {/* View 1: Application Studio */}
        {activeTab === "studio" && (
          <section
            ref={studioSectionRef}
            aria-labelledby="studioHeading"
            className="grid min-w-0 grid-cols-1 gap-6 overflow-x-clip rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 dark:border-slate-800 dark:bg-[#11182b]"
          >
            <div className="flex items-start gap-3">
              <span className="grid size-6 shrink-0 place-items-center rounded-lg border border-slate-200 bg-slate-100 font-mono text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-[#1c2640] dark:text-slate-300">
                1
              </span>
              <div className="min-w-0">
                <h2
                  id="studioHeading"
                  className="font-display text-base font-semibold text-slate-900 dark:text-white"
                >
                  Application inputs
                </h2>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Company name focuses online research; pasted job content takes
                  priority over URL text.
                </p>
              </div>
            </div>

            {/* Resume Upload Card (opaque panel; glass on controls) */}
            <div className="grid gap-3 rounded-2xl border border-blue-200 bg-[#eef4ff] p-4 dark:border-blue-900/80 dark:bg-[#14203b]">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Resume upload
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Upload a PDF, DOCX, or TXT resume. Files are processed in
                  memory and not saved by this prototype. Text-based PDFs work
                  best — scanned PDFs cannot be read.
                </p>
              </div>

              <input
                ref={fileInputRef}
                id="resumeFileInput"
                type="file"
                className="sr-only"
                accept=".pdf,.docx,.txt,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={(event) =>
                  handleFileChange(event.target.files?.[0] || null)
                }
              />

              <div className="flex flex-wrap items-center gap-2.5">
                <GlassButton
                  size="lg"
                  material="tinted"
                  className="bg-slate-900 text-white dark:bg-[#253252] dark:text-slate-100"
                  icon={<HugeiconsIcon icon={Upload04Icon} />}
                  iconPosition="start"
                  onClick={() => fileInputRef.current?.click()}
                >
                  {resumeFile ? "Change resume" : "Choose resume file"}
                </GlassButton>

                {resumeFile && (
                  <>
                    <span className="inline-flex h-12 max-w-full items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-sm font-medium text-slate-800 dark:border-slate-700 dark:bg-[#1b2744] dark:text-slate-100">
                      <HugeiconsIcon
                        icon={File01Icon}
                        className="size-4 shrink-0 text-blue-600 dark:text-blue-400"
                      />
                      <span className="truncate">{resumeFile.name}</span>
                      <span className="shrink-0 font-mono text-xs text-slate-400">
                        {formatBytes(resumeFile.size)}
                      </span>
                    </span>
                    <GlassButton
                      size="lg"
                      material="tinted"
                      aria-label="Remove selected resume"
                      className="w-12 bg-slate-900 px-0! text-white dark:bg-[#253252] dark:text-slate-100"
                      onClick={clearResumeFile}
                    >
                      <HugeiconsIcon icon={Cancel01Icon} />
                    </GlassButton>
                  </>
                )}
              </div>

              <p className="text-xs text-slate-500 dark:text-slate-400">
                {resumeNote}
              </p>
            </div>

            {/* Job URL Field (48px tinted GlassInput) */}
            <div
              className={`min-w-0 transition-[padding] duration-300 ease-out ${
                urlErrorShown ? "pb-8" : "pb-0"
              }`}
            >
              <Field
                name="jobUrl"
                invalid={jobUrlInvalid ? true : undefined}
                className="flex min-w-0 flex-col gap-2"
              >
                <FieldLabel className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  Job URL
                </FieldLabel>
                <GlassInput
                  id="jobUrlInput"
                  size="lg"
                  type="url"
                  material="tinted"
                  className="w-full min-w-0 border border-slate-200 bg-[#f4f7fd] text-slate-900 dark:border-slate-700 dark:bg-[#17213a] dark:text-slate-100"
                  placeholder="https://company.com/careers/job-title"
                  clearLabel="Clear URL"
                  start={<HugeiconsIcon icon={Link01Icon} />}
                  value={jobUrl}
                  onValueChange={(next) => {
                    setJobUrl(next);
                    if (jobUrlInvalid && isValidOptionalUrl(next)) {
                      setJobUrlInvalid(false);
                    }
                    bumpResetIfCompleted();
                  }}
                />
                <GlassInputError
                  key={urlErrorTick}
                  match={jobUrlInvalid}
                  onShownChange={setUrlErrorShown}
                >
                  Enter a valid http:// or https:// URL.
                </GlassInputError>
              </Field>
            </div>

            {/* Company Name Field (48px tinted GlassInput) */}
            <Field name="companyName" className="flex min-w-0 flex-col gap-2">
              <FieldLabel className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Company name
              </FieldLabel>
              <GlassInput
                id="companyNameInput"
                size="lg"
                type="text"
                material="tinted"
                className="w-full min-w-0 border border-slate-200 bg-[#f4f7fd] text-slate-900 dark:border-slate-700 dark:bg-[#17213a] dark:text-slate-100"
                placeholder="Company name, e.g. Acme Infrastructure"
                clearLabel="Clear company"
                start={<HugeiconsIcon icon={Building03Icon} />}
                value={companyName}
                onValueChange={(next) => {
                  setCompanyName(next);
                  bumpResetIfCompleted();
                }}
              />
            </Field>

            {/* Job Hiring Content (multi-line textarea per Liquid Glass input.md) */}
            <label className="grid gap-2">
              <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Job hiring content
              </span>
              <textarea
                id="jobTextInput"
                rows={9}
                value={jobText}
                onChange={(event) => {
                  setJobText(event.target.value);
                  bumpResetIfCompleted();
                }}
                placeholder="Paste the job description, responsibilities, requirements, and company context here."
                className="w-full resize-y rounded-2xl border border-slate-300 bg-[#f8faff] px-4 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/15 focus:outline-none dark:border-slate-700 dark:bg-[#17213a] dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </label>

            {/* Writing Tone (48px GlassSelect with stretching neck) */}
            <GlassSelect
              label="Writing tone"
              className="w-full"
              value={writingTone}
              onValueChange={(next) => {
                if (next) {
                  setWritingTone(next);
                  bumpResetIfCompleted();
                }
              }}
              options={WRITING_TONE_OPTIONS}
            />

            {/* Staged Progress */}
            {showProgress && (
              <div
                aria-live="polite"
                className="grid gap-2.5 rounded-2xl border border-blue-200 bg-[#eef4ff] p-4 dark:border-blue-900/80 dark:bg-[#14203b]"
              >
                <div className="flex items-center justify-between gap-3 text-xs">
                  <strong className="font-semibold text-slate-900 dark:text-white">
                    {progressLabel}
                  </strong>
                  <span className="font-mono font-semibold text-blue-700 dark:text-blue-300">
                    {progressValue}%
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-300/60 dark:bg-white/15">
                  <div
                    className="h-full rounded-full bg-[#155eef] transition-[width] duration-300 dark:bg-[#4d8bff]"
                    style={{ width: `${progressValue}%` }}
                  />
                </div>
                <ol className="mt-1 grid gap-1.5">
                  {PROGRESS_STAGES.map((stage, idx) => {
                    const state =
                      progressAllDone || idx < progressStageIndex
                        ? "done"
                        : idx === progressStageIndex
                          ? "active"
                          : "pending";
                    return (
                      <li
                        key={stage.label}
                        className={`flex items-center gap-2 text-xs font-medium ${
                          state === "done"
                            ? "text-slate-800 dark:text-slate-200"
                            : state === "active"
                              ? "text-slate-950 dark:text-white"
                              : "text-slate-400 dark:text-slate-500"
                        }`}
                      >
                        <span
                          className={`grid size-4 shrink-0 place-items-center rounded-full border-2 text-[10px] font-bold ${
                            state === "done"
                              ? "border-[#155eef] bg-[#155eef] text-white dark:border-[#4d8bff] dark:bg-[#4d8bff]"
                              : state === "active"
                                ? "step-dot-active border-[#155eef] dark:border-[#4d8bff]"
                                : "border-slate-300 dark:border-white/20"
                          }`}
                        >
                          {state === "done" ? "✓" : ""}
                        </span>
                        <span>{stage.label}</span>
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}

            {/* Manual Paste Warning */}
            {manualPasteWarning && (
              <p
                role="alert"
                className="rounded-2xl border border-orange-300 bg-[#fff5eb] px-4 py-3 text-sm font-semibold text-orange-900 dark:border-orange-800 dark:bg-[#2b1a10] dark:text-orange-200"
              >
                Paste the job description manually. The job URL could not be
                read reliably.
              </p>
            )}

            {/* Single Primary Async Action Button */}
            <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
              <GlassActionButton
                id="generateKitButton"
                aria-label="Generate application kit"
                size="lg"
                material="tinted"
                className="bg-[#155eef] text-white dark:bg-[#3b82f6]"
                resetKey={actionResetKey}
                icon={<HugeiconsIcon icon={SparklesIcon} />}
                pendingLabel="Generating kit"
                successLabel="Kit ready"
                errorLabel={actionError || "Retry generation"}
                onAction={runGenerateKit}
                sweep={{
                  change: () => {
                    setActiveKitTab("analysis");
                    setActiveTab("kit");
                  },
                  from: "center",
                  colors: ["#0b3fb8", "#155eef", "#5aa9ff", "#d6e9ff"],
                }}
              >
                Generate Application Kit
              </GlassActionButton>
            </div>
          </section>
        )}

        {/* View 2: Generated Application Kit */}
        {activeTab === "kit" && (
          <section
            aria-labelledby="kitHeading"
            className="grid min-w-0 grid-cols-1 gap-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 dark:border-slate-800 dark:bg-[#11182b]"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="grid size-6 shrink-0 place-items-center rounded-lg border border-slate-200 bg-slate-100 font-mono text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-[#1c2640] dark:text-slate-300">
                  2
                </span>
                <div className="min-w-0">
                  <h2
                    id="kitHeading"
                    className="font-display text-base font-semibold text-slate-900 dark:text-white"
                  >
                    Generated application kit
                  </h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    Move through each generated section without losing the
                    target role context.
                  </p>
                </div>
              </div>

              {activeKitPayload && (
                <GlassButton
                  id="saveKitButton"
                  size="md"
                  material="tinted"
                  className="bg-[#155eef] text-white dark:bg-[#3b82f6]"
                  icon={<HugeiconsIcon icon={Bookmark02Icon} />}
                  iconPosition="start"
                  onClick={saveCurrentKit}
                >
                  Save Application Kit
                </GlassButton>
              )}
            </div>

            {!activeKitPayload ? (
              <div className="grid justify-items-start gap-4 rounded-2xl border border-dashed border-slate-300 bg-[#f4f7fd] p-6 dark:border-slate-700 dark:bg-[#17213a]">
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Generate an application kit from the studio first. Analysis,
                  resume suggestions, cover letter, and email will appear here.
                </p>
                <GlassButton
                  size="md"
                  material="tinted"
                  className="bg-[#155eef] text-white dark:bg-[#3b82f6]"
                  onClick={() => setActiveTab("studio")}
                >
                  Open Studio
                </GlassButton>
              </div>
            ) : (
              <div className="grid gap-6" aria-live="polite">
                {/* Summary + Fit Ring */}
                <div className="grid grid-cols-1 items-start gap-5 border-b border-slate-200 pb-6 sm:grid-cols-[minmax(0,1fr)_auto] dark:border-slate-800">
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] font-semibold tracking-wider text-blue-600 uppercase dark:text-blue-400">
                      Target role
                    </p>
                    <h3 className="mt-1 font-display text-xl font-bold tracking-tight text-slate-950 dark:text-white">
                      {kitJob.title || "Untitled role"}
                    </h3>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                      {kitJob.company || "Unknown company"} &mdash;{" "}
                      {kitJob.location || "Not specified"}
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      {`${
                        activeKitPayload.source?.type === "manual"
                          ? "Generated from pasted job content"
                          : "Generated from job URL"
                      }${
                        activeKitPayload.resume?.filename
                          ? ` using ${activeKitPayload.resume.filename}`
                          : ""
                      }. ${
                        researchResults.length
                          ? `Company research used ${researchResults.length} web source${researchResults.length === 1 ? "" : "s"}.`
                          : researchWarning || ""
                      }`.trim()}
                    </p>
                  </div>

                  <FitScoreRing
                    score={kitFit.overallScore ?? 0}
                    deterministic={isDemoMode}
                  />
                </div>

                {/* Single-row Liquid Glass Sub-Tab Navigation */}
                <div className="flex justify-start overflow-x-clip py-1">
                  <GlassTabs<KitSubTabId>
                    key={`kit-${isDark ? "dark" : "light"}-${isCompactViewport ? "sm" : "md"}`}
                    aria-label="Generated kit sections"
                    size={isCompactViewport ? "sm" : "md"}
                    highlightClassName="bg-white shadow-xs dark:bg-[#243252]"
                    value={activeKitTab}
                    onValueChange={setActiveKitTab}
                    options={KIT_SUB_TABS.map((tab) => ({
                      value: tab.value,
                      label: isCompactViewport ? tab.shortLabel : tab.label,
                      "aria-label": tab.label,
                    }))}
                  />
                </div>

                {/* Sub-panel 1: Analysis */}
                {activeKitTab === "analysis" && (
                  <div className="grid gap-4">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        Fit analysis
                      </h4>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                        {kitFit.fitSummary || "No fit summary generated."}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div className="rounded-2xl border border-slate-200 bg-[#f4f7fd] p-4 dark:border-slate-800 dark:bg-[#17213a]">
                        <h4 className="text-xs font-bold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                          Strong matches
                        </h4>
                        <ul className="mt-3 flex flex-wrap gap-2">
                          {strongMatches.length ? (
                            strongMatches.map((item, idx) => (
                              <li
                                key={`${item}-${idx}`}
                                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/12 px-3 py-1 text-xs font-semibold text-emerald-800 dark:border-emerald-400/35 dark:bg-emerald-400/15 dark:text-emerald-200"
                              >
                                <span aria-hidden>✓</span>
                                <span>{item}</span>
                              </li>
                            ))
                          ) : (
                            <li className="rounded-full border border-slate-200 px-3 py-1 text-xs text-slate-500 dark:border-slate-700">
                              No items generated.
                            </li>
                          )}
                        </ul>
                      </div>

                      <div className="rounded-2xl border border-slate-200 bg-[#f4f7fd] p-4 dark:border-slate-800 dark:bg-[#17213a]">
                        <h4 className="text-xs font-bold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                          Gaps to handle
                        </h4>
                        <ul className="mt-3 flex flex-wrap gap-2">
                          {gaps.length ? (
                            gaps.map((item, idx) => (
                              <li
                                key={`${item}-${idx}`}
                                className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/12 px-3 py-1 text-xs font-semibold text-amber-900 dark:border-amber-400/35 dark:bg-amber-400/15 dark:text-amber-200"
                              >
                                <span aria-hidden>!</span>
                                <span>{item}</span>
                              </li>
                            ))
                          ) : (
                            <li className="rounded-full border border-slate-200 px-3 py-1 text-xs text-slate-500 dark:border-slate-700">
                              No items generated.
                            </li>
                          )}
                        </ul>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-[#f4f7fd] p-4 text-sm leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-[#17213a] dark:text-slate-300">
                      {kitFit.applicationStrategy ||
                        "No application strategy generated."}
                    </div>

                    <div className="grid gap-3 rounded-2xl border border-slate-200 bg-[#f4f7fd] p-4 dark:border-slate-800 dark:bg-[#17213a]">
                      <div>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                          Company research
                        </h4>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {researchWarning
                            ? researchWarning
                            : `${researchResults.length} web source${researchResults.length === 1 ? "" : "s"}${researchQuery ? ` for "${researchQuery}"` : ""}`}
                        </p>
                      </div>

                      {researchResults.length ? (
                        <div className="grid gap-3">
                          {researchResults.map((result, idx) => {
                            const url = safeHttpUrl(result.url);
                            let domain = "";
                            try {
                              domain = url
                                ? new URL(url).hostname.replace(/^www\./, "")
                                : "";
                            } catch {
                              domain = "";
                            }
                            return (
                              <article
                                key={`${url || result.title}-${idx}`}
                                className="grid gap-1 border-t border-slate-200 pt-3 dark:border-slate-800"
                              >
                                {url ? (
                                  <a
                                    href={url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-sm font-semibold text-slate-900 hover:text-blue-600 hover:underline dark:text-slate-100 dark:hover:text-blue-400"
                                  >
                                    {result.title || domain || "Untitled source"}
                                  </a>
                                ) : (
                                  <strong className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                    {result.title || "Untitled source"}
                                  </strong>
                                )}
                                {domain && (
                                  <span className="font-mono text-[11px] text-slate-400">
                                    {domain}
                                  </span>
                                )}
                                {result.snippet && (
                                  <p className="line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                                    {result.snippet}
                                  </p>
                                )}
                              </article>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          No company search snippets were available for this run.
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Sub-panel 2: Resume Suggestions */}
                {activeKitTab === "resume" && (
                  <div className="grid gap-3">
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      Resume revision suggestions
                    </h4>
                    {suggestions.length ? (
                      <div className="grid gap-3">
                        {suggestions.map((suggestion, idx) => (
                          <article
                            key={`${suggestion.section}-${idx}`}
                            className="grid gap-2 rounded-2xl border border-slate-200 bg-[#f4f7fd] p-4 dark:border-slate-800 dark:bg-[#17213a]"
                          >
                            <strong className="text-sm font-semibold text-slate-900 dark:text-white">
                              {suggestion.section || "Resume section"}
                            </strong>
                            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                              {suggestion.problem ||
                                "No problem statement generated."}
                            </p>
                            <div className="border-l-3 border-blue-400 pl-3 text-sm leading-relaxed text-slate-900 dark:border-blue-500 dark:text-slate-100">
                              {suggestion.suggestedRevision ||
                                "No revision generated."}
                            </div>
                            {suggestion.reason && (
                              <small className="text-xs text-slate-500 dark:text-slate-400">
                                {suggestion.reason}
                              </small>
                            )}
                          </article>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        No resume revisions generated.
                      </p>
                    )}
                  </div>
                )}

                {/* Sub-panel 3 & 4: Cover Letter & Email */}
                {(activeKitTab === "cover" || activeKitTab === "email") && (
                  <div className="grid gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        {activeKitTab === "cover"
                          ? "Dedicated cover letter"
                          : "Application email"}
                      </h4>
                      <GlassButton
                        size="md"
                        material="tinted"
                        aria-label={
                          copiedSource === activeKitTab
                            ? "Copied to clipboard"
                            : activeKitTab === "cover"
                              ? "Copy cover letter text"
                              : "Copy application email text"
                        }
                        className={
                          copiedSource === activeKitTab
                            ? "bg-emerald-600 text-white"
                            : "bg-slate-900 text-white dark:bg-[#253252] dark:text-slate-100"
                        }
                        icon={
                          <HugeiconsIcon
                            icon={
                              copiedSource === activeKitTab
                                ? CheckmarkCircle02Icon
                                : Copy01Icon
                            }
                          />
                        }
                        iconPosition="start"
                        onClick={() => copyDocument(activeKitTab)}
                      >
                        {copiedSource === activeKitTab ? "Copied" : "Copy text"}
                      </GlassButton>
                    </div>

                    <strong className="font-display text-base font-semibold text-slate-900 dark:text-white">
                      {activeKitTab === "cover"
                        ? activeKitPayload.kit.coverLetter?.subject ||
                          "Cover letter"
                        : activeKitPayload.kit.applicationEmail?.subject ||
                          "Application email"}
                    </strong>

                    <div className="grid gap-3.5 rounded-2xl border border-slate-200 bg-[#fffef9] p-6 font-serif text-base leading-relaxed text-slate-800 shadow-xs dark:border-slate-700 dark:bg-[#fcfaf4] dark:text-slate-800">
                      {(splitParagraphs(
                        activeKitTab === "cover"
                          ? activeKitPayload.kit.coverLetter?.body
                          : activeKitPayload.kit.applicationEmail?.body,
                      ).length
                        ? splitParagraphs(
                            activeKitTab === "cover"
                              ? activeKitPayload.kit.coverLetter?.body
                              : activeKitPayload.kit.applicationEmail?.body,
                          )
                        : ["No copy generated."]
                      ).map((paragraph, idx) => (
                        <p key={idx} className="whitespace-pre-line">
                          {paragraph}
                        </p>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* View 3: Saved Kits */}
        {activeTab === "tracker" && (
          <section
            aria-labelledby="trackerHeading"
            className="grid min-w-0 grid-cols-1 gap-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 dark:border-slate-800 dark:bg-[#11182b]"
          >
            <div className="flex items-start gap-3">
              <span className="grid size-6 shrink-0 place-items-center rounded-lg border border-slate-200 bg-slate-100 font-mono text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-[#1c2640] dark:text-slate-300">
                3
              </span>
              <div className="min-w-0">
                <h2
                  id="trackerHeading"
                  className="font-display text-base font-semibold text-slate-900 dark:text-white"
                >
                  Saved application kits
                </h2>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Saved kits keep the target role, fit score, cover letter, and
                  email together. Kits are stored in this browser only.
                </p>
              </div>
            </div>

            {savedKits.length ? (
              <div className="grid min-w-0 grid-cols-1 gap-3">
                {savedKits.map((savedKit, index) => {
                  const job = savedKit.kit?.job || {};
                  const fit = savedKit.kit?.fitAnalysis || {};
                  const title = job.title || "Untitled role";
                  return (
                    <article
                      key={savedKit.id}
                      className="flex min-w-0 flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-[#f4f7fd] p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-[#17213a]"
                    >
                      <div className="min-w-0">
                        <strong className="block truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {title}
                        </strong>
                        <span className="mt-0.5 block truncate text-xs text-slate-500 dark:text-slate-400">
                          {job.company || "Unknown company"} &mdash;{" "}
                          {job.location || "Not specified"} &mdash;{" "}
                          {savedKit.status || "Saved"}
                        </span>
                        <small className="mt-1 block truncate font-mono text-xs font-semibold text-blue-700 dark:text-blue-400">
                          {fit.overallScore ?? 0}/100 &mdash;{" "}
                          {savedKit.kit?.applicationEmail?.subject ||
                            "Application email generated"}
                        </small>
                      </div>

                      <div className="shrink-0">
                        <GlassButtonGroup
                          key={`${savedKit.id}-${isDark ? "dark" : "light"}`}
                          size="sm"
                          aria-label={`Actions for ${title}`}
                          className="border border-slate-200 bg-[#eef2fa] text-slate-900 dark:border-slate-700 dark:bg-[#222e4c] dark:text-slate-100"
                        >
                          <GlassButtonGroupItem
                            onClick={() => openSavedKit(savedKit)}
                          >
                            Open
                          </GlassButtonGroupItem>
                          <GlassButtonGroupSeparator />
                          <GlassButtonGroupItem
                            aria-label={`Delete ${title}`}
                            onClick={() => deleteSavedKit(savedKit, index)}
                            className="px-2.5 text-rose-600 dark:text-rose-400"
                          >
                            <HugeiconsIcon icon={Delete02Icon} />
                          </GlassButtonGroupItem>
                        </GlassButtonGroup>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="grid justify-items-start gap-4 rounded-2xl border border-dashed border-slate-300 bg-[#f4f7fd] p-6 dark:border-slate-700 dark:bg-[#17213a]">
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  No saved application kits yet.
                </p>
                <GlassButton
                  size="md"
                  material="tinted"
                  className="bg-[#155eef] text-white dark:bg-[#3b82f6]"
                  onClick={() => setActiveTab("studio")}
                >
                  Go to Studio
                </GlassButton>
              </div>
            )}
          </section>
        )}
      </main>

      <GlassToaster
        side="top"
        align="end"
        offset={20}
        gather={false}
        title="Notifications"
        className="mt-16! max-md:mt-28! w-[min(21rem,calc(100vw-2.5rem))]!"
      />
    </div>
  );
}

export default App;
