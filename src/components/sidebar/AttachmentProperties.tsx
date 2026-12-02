import { useState } from "react";
import type { PdfAttachmentDraft } from "@legir/pdf-model";
import { useLanguage } from "@/components/language-provider";
import { Button } from "@/components/ui/button";
import {
  AttachmentEditError,
  type AttachmentEdit,
} from "@/store/slices/attachmentSlice";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export default function AttachmentProperties({
  file,
  save,
  close,
}: {
  file: PdfAttachmentDraft;
  save: (edit: AttachmentEdit) => void;
  close: () => void;
}) {
  const { t } = useLanguage();
  const [name, setName] = useState(file.name);
  const [description, setDescription] = useState(file.description ?? "");
  const [mime, setMime] = useState(file.mimeType ?? "");
  const [error, setError] = useState("");
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{t("attachments.properties")}</DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            try {
              save({
                kind: "properties",
                id: file.id,
                name,
                description: description || undefined,
                mimeType: mime.trim() || undefined,
              });
              close();
            } catch (cause) {
              setError(
                cause instanceof AttachmentEditError
                  ? t(cause.key)
                  : String(cause),
              );
            }
          }}
        >
          <label className="grid gap-1.5 text-sm">
            {t("attachments.name")}
            <Input
              value={name}
              required
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label className="grid gap-1.5 text-sm">
            {t("attachments.description")}
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
          <label className="grid gap-1.5 text-sm">
            {t("attachments.type")}
            <Input
              value={mime}
              disabled={!file.embedded}
              onChange={(e) => setMime(e.target.value)}
            />
          </label>
          {error && (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={close}>
              {t("common.actions.cancel")}
            </Button>
            <Button type="submit">{t("common.actions.save")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
