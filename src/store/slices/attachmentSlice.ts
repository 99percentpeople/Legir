import { createShortId } from "@/utils/createShortId";
import type { PdfAttachmentDraft, PdfAttachmentInfo } from "@legir/pdf-model";
import {
  assertPdfPermissionOperation,
  mergePdfPermissionDirtyScopes,
} from "@legir/pdf-model/pdfPermissions";
import type { EditorActions, EditorStoreSlice } from "../store.types";
import { captureHistorySnapshot } from "./historySlice";

export type AttachmentEdit =
  | {
      kind: "add";
      files: { name: string; bytes: Uint8Array; mimeType?: string }[];
    }
  | {
      kind: "properties";
      id: string;
      name: string;
      description?: string;
      mimeType?: string;
    }
  | { kind: "replace"; id: string; bytes: Uint8Array; mimeType?: string }
  | { kind: "remove"; id: string };

export class AttachmentEditError extends Error {
  constructor(readonly key: string) {
    super(key);
  }
}

function validateName(name: string, existing: Set<string>) {
  if (
    !name.trim() ||
    name === "." ||
    name === ".." ||
    name.length > 1024 ||
    Array.from(name).some(
      (char) =>
        char === "/" ||
        char === "\\" ||
        char.charCodeAt(0) < 32 ||
        char.charCodeAt(0) === 127,
    ) ||
    /[\uD800-\uDFFF]/u.test(name)
  )
    throw new AttachmentEditError("attachments.invalid_name");
  if (existing.has(name))
    throw new AttachmentEditError("attachments.duplicate");
}

function validateMime(mime: string | undefined) {
  if (
    mime !== undefined &&
    !/^[a-zA-Z0-9!#$&^_.+-]+\/[a-zA-Z0-9!#$&^_.+-]+$/.test(mime)
  )
    throw new AttachmentEditError("attachments.invalid_type");
}

function applyEdit(
  current: PdfAttachmentDraft[],
  edit: AttachmentEdit,
): PdfAttachmentDraft[] {
  if (edit.kind === "add") {
    if (!edit.files.length) return current;
    if (current.length + edit.files.length > 10000)
      throw new AttachmentEditError("attachments.too_many");
    const names = new Set(current.map((file) => file.name));
    const added = edit.files.map((file) => {
      validateName(file.name, names);
      validateMime(file.mimeType);
      names.add(file.name);
      return {
        ...file,
        added: true as const,
        embedded: true,
        id: createShortId("file"),
        size: file.bytes.length,
      };
    });
    return [...current, ...added];
  }
  const before = current.find((file) => file.id === edit.id);
  if (!before) throw new AttachmentEditError("attachments.missing");
  if (edit.kind === "remove")
    return current.filter((file) => file.id !== edit.id);

  if (edit.mimeType !== before.mimeType) validateMime(edit.mimeType);
  let next: PdfAttachmentDraft;
  if (edit.kind === "replace") {
    next = {
      ...before,
      bytes: edit.bytes,
      embedded: true,
      size: edit.bytes.length,
      mimeType: edit.mimeType ?? before.mimeType,
    };
  } else {
    if (edit.name !== before.name)
      validateName(edit.name, new Set(current.map((file) => file.name)));
    if (
      edit.name === before.name &&
      edit.description === before.description &&
      edit.mimeType === before.mimeType
    )
      return current;
    if (!before.embedded && edit.mimeType !== before.mimeType)
      throw new AttachmentEditError("attachments.external");
    next = {
      ...before,
      name: edit.name,
      description: edit.description,
      mimeType: edit.mimeType,
    };
  }
  return current.map((file) => (file.id === edit.id ? next : file));
}

export const createAttachmentSlice: EditorStoreSlice<
  Pick<EditorActions, "editAttachments">
> = (set, get) => ({
  editAttachments: (source: PdfAttachmentInfo[], edit: AttachmentEdit) => {
    const state = get();
    if (!state.pdfBytes || state.documentLoadState !== "ready")
      throw new AttachmentEditError("attachments.unavailable");
    assertPdfPermissionOperation("edit_attachments", state.documentPermissions);
    const current = state.attachmentDraft ?? source;
    const next = applyEdit(current, edit);
    if (next === current) return;
    set({
      attachmentDraft: next,
      past: [...state.past, captureHistorySnapshot(state)].slice(-50),
      future: [],
      isDirty: true,
      dirtyPermissionScopes: mergePdfPermissionDirtyScopes(
        state.dirtyPermissionScopes,
        { modifyContents: true },
      ),
    });
  },
});
