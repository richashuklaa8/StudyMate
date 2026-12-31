import type { SummarySections } from "../types/studymate";

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, index);
  return `${value.toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

export function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Just now";
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export function validatePdfFile(file: File): string | null {
  const maxBytes = 15 * 1024 * 1024;
  const isPdfName = file.name.toLowerCase().endsWith(".pdf");
  const isPdfType = !file.type || file.type === "application/pdf";
  if (!isPdfName || !isPdfType) {
    return "Only PDF files (.pdf) are supported.";
  }
  if (file.size === 0) {
    return "The selected PDF file appears to be empty.";
  }
  if (file.size > maxBytes) {
    return `PDF exceeds the 15 MB upload limit (${formatBytes(file.size)}).`;
  }
  return null;
}

/**
 * Fallback parser so plain-text summaries returned by a v1 backend
 * still render cleanly in the 5-section structured view.
 */
export function parseRawSummaryToSections(raw: string): SummarySections {
  const cleaned = raw.trim();
  const extractBlock = (startPattern: RegExp, nextPatterns: RegExp[]): string => {
    const startMatch = cleaned.match(startPattern);
    if (!startMatch || startMatch.index === undefined) return "";
    const startIdx = startMatch.index + startMatch[0].length;
    let endIdx = cleaned.length;
    for (const nextPattern of nextPatterns) {
      const slice = cleaned.slice(startIdx);
      const nextMatch = slice.match(nextPattern);
      if (nextMatch && nextMatch.index !== undefined) {
        endIdx = Math.min(endIdx, startIdx + nextMatch.index);
      }
    }
    return cleaned.slice(startIdx, endIdx).trim();
  };

  const p1 = /(?:^|\n)\s*(?:1\.\s*)?(?:📌\s*)?Short Overview[:\s]*/i;
  const p2 = /(?:^|\n)\s*(?:2\.\s*)?(?:🧠\s*)?Key Concepts[:\s]*/i;
  const p3 = /(?:^|\n)\s*(?:3\.\s*)?(?:📝\s*)?Important Points[:\s]*/i;
  const p4 = /(?:^|\n)\s*(?:4\.\s*)?(?:🎯\s*)?Exam(?:\s*(?:\/|and)\s*)?Revision Focus[:\s]*/i;
  const p5 = /(?:^|\n)\s*(?:5\.\s*)?(?:💡\s*)?Simple Explanation[:\s]*/i;

  const toBullets = (block: string): string[] =>
    block
      .split(/\r?\n/)
      .map((line) => line.replace(/^[\s•*\-–\d.)]+/, "").trim())
      .filter(Boolean);

  const shortOverview = extractBlock(p1, [p2, p3, p4, p5]);
  const keyConcepts = toBullets(extractBlock(p2, [p3, p4, p5]));
  const importantPoints = toBullets(extractBlock(p3, [p4, p5]));
  const examRevisionFocus = toBullets(extractBlock(p4, [p5]));
  const simpleExplanation = extractBlock(p5, []);

  if (!shortOverview && keyConcepts.length === 0 && importantPoints.length === 0) {
    return {
      shortOverview: cleaned,
      keyConcepts: [],
      importantPoints: [],
      examRevisionFocus: [],
      simpleExplanation: "",
    };
  }

  return {
    shortOverview,
    keyConcepts,
    importantPoints,
    examRevisionFocus,
    simpleExplanation,
  };
}

export function summarySectionsToMarkdown(title: string, sections: SummarySections): string {
  const parts: string[] = [`# ${title}`];
  if (sections.shortOverview) {
    parts.push(`## Short Overview\n${sections.shortOverview}`);
  }
  if (sections.keyConcepts.length > 0) {
    parts.push(`## Key Concepts\n${sections.keyConcepts.map((item) => `- ${item}`).join("\n")}`);
  }
  if (sections.importantPoints.length > 0) {
    parts.push(`## Important Points\n${sections.importantPoints.map((item) => `- ${item}`).join("\n")}`);
  }
  if (sections.examRevisionFocus.length > 0) {
    parts.push(
      `## Exam and Revision Focus\n${sections.examRevisionFocus.map((item) => `- ${item}`).join("\n")}`
    );
  }
  if (sections.simpleExplanation) {
    parts.push(`## Simple Explanation\n${sections.simpleExplanation}`);
  }
  return parts.join("\n\n");
}

export function summarySectionsToHtml(title: string, sections: SummarySections): string {
  const escape = (val: string) =>
    val.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const blocks: string[] = [`<h2>${escape(title)}</h2>`];
  if (sections.shortOverview) {
    blocks.push(`<h3>Short Overview</h3><p>${escape(sections.shortOverview)}</p>`);
  }
  if (sections.keyConcepts.length > 0) {
    blocks.push(
      `<h3>Key Concepts</h3><ul>${sections.keyConcepts
        .map((item) => `<li>${escape(item)}</li>`)
        .join("")}</ul>`
    );
  }
  if (sections.importantPoints.length > 0) {
    blocks.push(
      `<h3>Important Points</h3><ul>${sections.importantPoints
        .map((item) => `<li>${escape(item)}</li>`)
        .join("")}</ul>`
    );
  }
  if (sections.examRevisionFocus.length > 0) {
    blocks.push(
      `<h3>Exam & Revision Focus</h3><ul>${sections.examRevisionFocus
        .map((item) => `<li>${escape(item)}</li>`)
        .join("")}</ul>`
    );
  }
  if (sections.simpleExplanation) {
    blocks.push(`<h3>Simple Explanation</h3><p>${escape(sections.simpleExplanation)}</p>`);
  }
  return blocks.join("");
}

export function downloadTextFile(filename: string, content: string, mime = "text/plain;charset=utf-8"): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
