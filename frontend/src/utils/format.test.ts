import { describe, expect, it } from "vitest";
import {
  formatBytes,
  parseRawSummaryToSections,
  summarySectionsToHtml,
  summarySectionsToMarkdown,
  validatePdfFile,
} from "./format";

describe("format utilities", () => {
  it("formats byte sizes cleanly", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1024)).toBe("1.0 KB");
    expect(formatBytes(2.5 * 1024 * 1024)).toBe("2.5 MB");
  });

  it("validates PDF files by extension, type, and size", () => {
    const valid = new File(["%PDF-1.4 content"], "notes.pdf", { type: "application/pdf" });
    expect(validatePdfFile(valid)).toBeNull();

    const wrongExt = new File(["hello"], "notes.txt", { type: "text/plain" });
    expect(validatePdfFile(wrongExt)).toMatch(/Only PDF/);

    const emptyPdf = new File([], "empty.pdf", { type: "application/pdf" });
    expect(validatePdfFile(emptyPdf)).toMatch(/empty/);
  });

  it("parses v1 summary markdown into 5 structured sections", () => {
    const raw = `
1. 📌 Short Overview
Thermodynamics studies heat and work.

2. 🧠 Key Concepts
- First Law: Conservation of energy
- Entropy: Measure of disorder

3. 📝 Important Points
- Energy cannot be created or destroyed

4. 🎯 Exam/Revision Focus
- Memorize dU = Q - W

5. 💡 Simple Explanation
Energy changes form rather than disappearing.
`;
    const sections = parseRawSummaryToSections(raw);
    expect(sections.shortOverview).toContain("Thermodynamics");
    expect(sections.keyConcepts).toHaveLength(2);
    expect(sections.importantPoints).toHaveLength(1);
    expect(sections.examRevisionFocus).toHaveLength(1);
    expect(sections.simpleExplanation).toContain("changes form");

    const md = summarySectionsToMarkdown("Physics", sections);
    expect(md).toContain("# Physics");
    expect(md).toContain("## Key Concepts");

    const html = summarySectionsToHtml("Physics <101>", sections);
    expect(html).toContain("&lt;101&gt;");
    expect(html).toContain("<ul><li>First Law");
  });
});
