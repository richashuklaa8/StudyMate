import { describe, expect, it } from "vitest";
import { createId, studyRepo } from "./repository";

describe("LocalWorkspaceRepository fallback", () => {
  it("stores and retrieves items using memory fallback when IndexedDB is absent", async () => {
    const noteId = createId("note");
    await studyRepo.put("notes", {
      id: noteId,
      title: "Test Note",
      contentHtml: "<p>Hello</p>",
      plainText: "Hello",
      documentId: null,
      tags: ["test"],
      bookmarked: false,
      highlights: [],
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    });

    const notes = await studyRepo.getAll<{ id: string; title: string }>("notes");
    expect(notes.some((n) => n.id === noteId && n.title === "Test Note")).toBe(true);

    await studyRepo.remove("notes", noteId);
    const deleted = await studyRepo.getById("notes", noteId);
    expect(deleted).toBeNull();
  });
});
