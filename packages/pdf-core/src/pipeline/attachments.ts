import type { PdfAttachmentDraft } from "@legir/pdf-model";
import type { PDFDocument, PDFAttachmentUpdate } from "@legir/pdfium/authoring";

/** Reconcile against the immutable input inside the normal export transaction. */
export async function applyAttachmentDraft(
  doc: PDFDocument,
  draft: PdfAttachmentDraft[],
  checkpoint: () => Promise<void>,
) {
  const files = doc.getAttachments();
  const original = files.list();
  const byId = new Map(original.map((file) => [file.id, file]));
  const retained = new Set(
    draft.filter((file) => !file.added).map((file) => file.id),
  );
  for (const file of original) {
    if (!retained.has(file.id)) {
      await checkpoint();
      files.remove(file.id);
    }
  }

  // Free occupied destination names before applying edits (including A/B swaps).
  // Only rename entries that will actually change, preserving legacy duplicates.
  const destinations = new Set(
    draft
      .filter((file) => !file.added && file.name !== byId.get(file.id)?.name)
      .map((file) => file.name),
  );
  const reserved = new Set([...original, ...draft].map((file) => file.name));
  let suffix = 0;
  for (const file of draft) {
    if (file.added) continue;
    const before = byId.get(file.id);
    if (!before) throw new Error("Attachment not found");
    if (file.name !== before.name && destinations.has(before.name)) {
      let temporary: string;
      do {
        temporary = `Legir-rename-${++suffix}`;
      } while (reserved.has(temporary));
      await checkpoint();
      files.update(file.id, { name: temporary });
    }
  }

  for (const file of draft) {
    if (file.added) continue;
    const before = byId.get(file.id)!;
    const changes: PDFAttachmentUpdate = {};
    if (file.name !== before.name) changes.name = file.name;
    if (file.description !== before.description)
      changes.description = file.description ?? null;
    if (file.mimeType !== before.mimeType)
      changes.mimeType = file.mimeType ?? null;
    if (file.bytes !== undefined) changes.bytes = file.bytes;
    if (Object.keys(changes).length) {
      await checkpoint();
      files.update(file.id, changes);
    }
  }
  for (const file of draft) {
    if (file.added) {
      await checkpoint();
      files.add(file.bytes, file);
    }
  }
}
