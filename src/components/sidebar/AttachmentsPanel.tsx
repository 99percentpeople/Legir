import { useEffect, useRef, useState } from "react";
import { Download, Ellipsis, FilePlus2, Paperclip } from "lucide-react";
import type { PdfAttachmentDraft, PdfAttachmentInfo } from "@legir/pdf-model";
import { assertPdfPermissionOperation } from "@legir/pdf-model/pdfPermissions";
import { useEditorTabRuntime } from "@/app/editorTabs/runtimeContext";
import { useLanguage } from "@/components/language-provider";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { usePdfPermissionUi } from "@/hooks/usePdfPermissionUi";
import { getPdfWorkerForBytes } from "@/services/pdfService/pdfWorkerService";
import { saveFileAs } from "@/services/platform/files";
import {
  AttachmentEditError,
  type AttachmentEdit,
} from "@/store/slices/attachmentSlice";
import { useEditorView, useEditorViewApi } from "@/store/useEditorView";

import AttachmentProperties from "./AttachmentProperties";

function attachmentSize(bytes: number, locale: string) {
  const units = ["byte", "kilobyte", "megabyte", "gigabyte"];
  const index = bytes ? Math.min(3, Math.floor(Math.log10(bytes) / 3)) : 0;
  return new Intl.NumberFormat(locale, {
    style: "unit",
    unit: units[index],
    unitDisplay: "short",
    maximumFractionDigits: 1,
  }).format(bytes / 1000 ** index);
}

function downloadName(name: string) {
  const basename = name.split(/[\\/]/).at(-1) ?? "";
  const clean = Array.from(basename, (char) =>
    char.charCodeAt(0) < 32 ||
    char.charCodeAt(0) === 127 ||
    /[<>:"|?*]/.test(char)
      ? "_"
      : char,
  )
    .join("")
    .replace(/[. ]+$/, "");
  return clean && !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(clean)
    ? clean
    : "attachment";
}

export default function AttachmentsPanel() {
  const { t, effectiveLanguage } = useLanguage();
  const store = useEditorViewApi();
  const lifetime = useEditorTabRuntime()?.signal;
  const pdf = useEditorView((s) => s.pdfBytes);
  const loadState = useEditorView((s) => s.documentLoadState);
  const ready = loadState === "ready";
  const draft = useEditorView((s) => s.attachmentDraft);
  const permissions = usePdfPermissionUi(
    useEditorView((s) => s.documentPermissions),
  );
  const worker = pdf && getPdfWorkerForBytes(pdf);
  const [listing, setListing] = useState<{
    pdf: Uint8Array;
    files?: PdfAttachmentInfo[];
    error?: string;
  }>();
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<string>();
  const input = useRef<HTMLInputElement>(null);
  const replaceId = useRef<string | null>(null);

  useEffect(() => {
    if (!pdf || !ready || !worker) return;
    const controller = new AbortController();
    worker.documentCommand("listAttachments", {}, controller.signal).then(
      (files) => {
        if (!controller.signal.aborted) setListing({ pdf, files });
      },
      (cause) => {
        if (!controller.signal.aborted)
          setListing({ pdf, error: String(cause) });
      },
    );
    return () => controller.abort();
  }, [pdf, ready, worker, attempt]);

  const source = listing?.pdf === pdf ? listing?.files : undefined;
  const files = draft ?? source;
  const loadError =
    loadState === "error" || (ready && !worker)
      ? t("attachments.unavailable")
      : listing?.pdf === pdf
        ? listing?.error
        : undefined;
  const editingFile = files?.find((file) => file.id === editing);
  const canEdit = permissions.can("edit_attachments");
  const canExtract = permissions.can("extract_attachment");
  const change = (edit: AttachmentEdit) => {
    lifetime?.throwIfAborted();
    const state = store.getState();
    if (state.pdfBytes !== pdf || !source)
      throw new AttachmentEditError("attachments.unavailable");
    state.editAttachments(source, edit);
  };
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (cause) {
      if (!lifetime?.aborted)
        setError(
          cause instanceof AttachmentEditError ? t(cause.key) : String(cause),
        );
    } finally {
      setBusy(false);
    }
  };
  const pick = (id: string | null) => {
    replaceId.current = id;
    if (input.current) {
      input.current.multiple = id === null;
      input.current.click();
    }
  };
  const extract = (file: PdfAttachmentDraft) =>
    run(async () => {
      await saveFileAs({
        suggestedName: downloadName(file.name),
        mimeType: file.mimeType,
        bytes: async () => {
          lifetime?.throwIfAborted();
          const state = store.getState();
          if (state.pdfBytes !== pdf)
            throw new AttachmentEditError("attachments.unavailable");
          assertPdfPermissionOperation(
            "extract_attachment",
            state.documentPermissions,
          );
          if (file.bytes) return file.bytes;
          if (!worker) throw new AttachmentEditError("attachments.unavailable");
          return worker.documentCommand(
            "readAttachment",
            { attachmentId: file.id },
            lifetime,
          );
        },
      });
    });

  return (
    <section
      aria-label={t("attachments.title")}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="border-border flex items-center border-b px-2 pb-2">
        <Button
          size="sm"
          variant="outline"
          disabled={!source || !ready || busy || !canEdit}
          title={!canEdit ? permissions.restrictedTitle : undefined}
          onClick={() => pick(null)}
        >
          <FilePlus2 />
          {t("attachments.add")}
        </Button>
        <input
          ref={input}
          type="file"
          hidden
          multiple
          aria-label={t("attachments.add")}
          onChange={(event) => {
            const chosen = Array.from(event.currentTarget.files ?? []);
            event.currentTarget.value = "";
            if (!chosen.length) return;
            const id = replaceId.current;
            void run(async () => {
              const selected = await Promise.all(
                chosen.map(async (file) => ({
                  name: file.name,
                  bytes: new Uint8Array(await file.arrayBuffer()),
                  mimeType: file.type || undefined,
                })),
              );
              change(
                id === null
                  ? { kind: "add", files: selected }
                  : {
                      kind: "replace",
                      id,
                      bytes: selected[0].bytes,
                      mimeType: selected[0].mimeType,
                    },
              );
            });
          }}
        />
      </div>
      {error && (
        <p role="alert" className="text-destructive p-2 text-xs break-words">
          {error}
        </p>
      )}
      {loadError ? (
        <div className="p-3 text-sm" role="alert">
          <p>{loadError}</p>
          {ready && worker && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setListing(undefined);
                setAttempt((n) => n + 1);
              }}
            >
              {t("common.actions.retry")}
            </Button>
          )}
        </div>
      ) : !source || busy ? (
        <p role="status" className="text-muted-foreground px-3 py-2 text-xs">
          {t("common.processing")}
        </p>
      ) : null}
      {files?.length === 0 && (
        <p className="text-muted-foreground p-3 text-sm">
          {t("attachments.empty")}
        </p>
      )}
      <ul className="min-h-0 overflow-y-auto">
        {files?.map((file) => (
          <li
            key={file.id}
            className="border-border flex items-start gap-1 border-b px-2 py-2"
          >
            <Paperclip className="text-muted-foreground mt-1 size-3.5 shrink-0" />
            <div className="min-w-0 flex-1 text-xs">
              <div
                className="text-foreground truncate text-sm"
                title={file.name}
              >
                {file.name}
              </div>
              {file.description && (
                <p
                  className="text-muted-foreground line-clamp-2 break-words"
                  title={file.description}
                >
                  {file.description}
                </p>
              )}
              <span
                title={file.mimeType}
                className="text-muted-foreground block truncate"
              >
                {[
                  file.embedded ? null : t("attachments.external"),
                  file.size === undefined
                    ? null
                    : attachmentSize(file.size, effectiveLanguage),
                  file.mimeType,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </div>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={t("attachments.extract")}
              title={
                canExtract
                  ? t("attachments.extract")
                  : permissions.restrictedTitle
              }
              disabled={!file.embedded || !canExtract || busy}
              onClick={() => void extract(file)}
            >
              <Download />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={t("attachments.actions")}
                  title={
                    canEdit
                      ? t("attachments.actions")
                      : permissions.restrictedTitle
                  }
                  disabled={!source || !canEdit || busy}
                >
                  <Ellipsis />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => setEditing(file.id)}>
                  {t("attachments.properties")}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => pick(file.id)}>
                  {t("attachments.replace")}
                </DropdownMenuItem>
                <DropdownMenuItem
                  variant="destructive"
                  onSelect={() =>
                    void run(async () =>
                      change({ kind: "remove", id: file.id }),
                    )
                  }
                >
                  {t("attachments.remove")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </li>
        ))}
      </ul>
      {editingFile && (
        <AttachmentProperties
          key={editingFile.id}
          file={editingFile}
          save={change}
          close={() => setEditing(undefined)}
        />
      )}
    </section>
  );
}
