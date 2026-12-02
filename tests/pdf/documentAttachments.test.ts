import { expect, it } from "vitest";
import { DocumentSession } from "@legir/pdf-core";
import { getPDFium } from "@legir/pdf-core/runtime";
import type { PdfAttachmentDraft } from "@legir/pdf-model";
import { PDFDocument } from "@legir/pdfium/authoring";
import { UNRESTRICTED_PDF_PERMISSIONS } from "@legir/pdf-model/pdfPermissions";
import { createTestEditorStore } from "../helpers/editorStore";
import { commitDocumentSaveState } from "@/app/editorTabs/saveState";

it("reconciles name swaps, replacements, removals and additions across repeated exports from one owner", async () => {
  const doc = await PDFDocument.create();
  doc.addPage();
  const files = doc.getAttachments();
  const a = files.add(Uint8Array.of(1), { name: "a.txt", description: "old" });
  const b = files.add(Uint8Array.of(2), {
    name: "b.txt",
    mimeType: "text/plain",
  });
  files.add(Uint8Array.of(3), { name: "removed" });
  const engine = await getPDFium();
  const owner = new DocumentSession(engine, await doc.save());
  doc.destroy();
  const draft: PdfAttachmentDraft[] = [
    {
      ...a,
      name: "b.txt",
      description: undefined,
      bytes: Uint8Array.of(0, 255, 42),
      mimeType: "application/octet-stream",
    },
    { ...b, name: "a.txt", description: "保留", mimeType: undefined },
    {
      id: "local",
      added: true,
      name: "空文件",
      embedded: true,
      bytes: new Uint8Array(),
    },
  ];
  const request = {
    fields: [],
    annotations: [],
    options: { attachmentDraft: draft },
  };
  try {
    await expect(
      owner.export({
        ...request,
        options: { attachmentDraft: [...draft, { ...a, id: "missing" }] },
      }),
    ).rejects.toThrow();
    for (const title of ["First save", "Second save"]) {
      const output = await owner.export({ ...request, metadata: { title } });
      const reopened = new DocumentSession(engine, output);
      try {
        const items = reopened.listAttachments();
        expect(items).toHaveLength(3);
        expect(items.find((f) => f.id === a.id)).toMatchObject({
          name: "b.txt",
          size: 3,
          description: undefined,
          mimeType: "application/octet-stream",
        });
        expect(items.find((f) => f.id === b.id)).toMatchObject({
          name: "a.txt",
          description: "保留",
          mimeType: undefined,
        });
        expect(reopened.readAttachment(a.id)).toEqual(draft[0].bytes);
        expect(reopened.readAttachment(b.id)).toEqual(Uint8Array.of(2));
        expect(
          reopened.readAttachment(items.find((f) => f.name === "空文件")!.id),
        ).toHaveLength(0);
      } finally {
        reopened.dispose();
      }
    }
    expect(owner.readAttachment(a.id)).toEqual(Uint8Array.of(1));
    expect(owner.listAttachments().map((f) => f.name)).toEqual([
      "a.txt",
      "b.txt",
      "removed",
    ]);
    const restricted = {
      ...UNRESTRICTED_PDF_PERMISSIONS,
      canModifyContents: false,
    };
    await expect(
      owner.export({
        ...request,
        metadata: { documentPermissions: restricted },
      }),
    ).rejects.toThrow("edit_attachments");
    const empty = new DocumentSession(
      engine,
      await owner.export({ ...request, options: { attachmentDraft: [] } }),
    );
    try {
      expect(empty.listAttachments()).toEqual([]);
    } finally {
      empty.dispose();
    }
  } finally {
    owner.dispose();
  }
});

it("keeps attachment batches atomic, shares bytes in history and preserves edits made during save", () => {
  const store = createTestEditorStore();
  const { editAttachments, undo, redo } = store.getState();
  const bytes = Uint8Array.of(1, 2, 3);
  const file = { name: "data.bin", bytes };
  try {
    expect(() =>
      editAttachments([], { kind: "add", files: [file, file] }),
    ).toThrow("duplicate");
    expect(store.getState().past).toHaveLength(0);
    editAttachments([], { kind: "add", files: [file] });
    const saving = store.getState();
    const { id } = saving.attachmentDraft![0];
    editAttachments([], {
      kind: "properties",
      id,
      name: "数据.bin",
      description: "新描述",
    });
    expect(store.getState().attachmentDraft![0].bytes).toBe(bytes);
    expect(
      commitDocumentSaveState(
        store,
        saving,
        { kind: "tauri", path: "/saved.pdf" },
        "saved.pdf",
      ),
    ).toBe(false);
    undo();
    expect(store.getState().isDirty).toBe(false);
    redo();
    expect(store.getState().isDirty).toBe(true);
    editAttachments([], { kind: "remove", id });
    expect(store.getState().attachmentDraft).toEqual([]);
    undo();
    expect(store.getState().attachmentDraft![0]).toMatchObject({
      name: "数据.bin",
      bytes,
    });
    store.setState({
      documentPermissions: {
        ...UNRESTRICTED_PDF_PERMISSIONS,
        canModifyContents: false,
      },
    });
    expect(() => editAttachments([], { kind: "remove", id })).toThrow(
      "edit_attachments",
    );
  } finally {
    store.dispose();
  }
});
