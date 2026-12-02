import type {
  ControlPropertyKey,
  ControlPropertyValue,
} from "@/lib/controlProperties/types";
import type { StateCreator } from "zustand";
import type { PDFWorkerService } from "@/services/pdfService/pdfWorkerService";
import type {
  ControlClipboardPayload,
  ControlPasteTarget,
} from "@/lib/controlClipboard/types";

import type {
  Annotation,
  AnnotationReply,
  AppOptions,
  ControlLayerMove,
  DialogName,
  EditorState,
  EditorUiState,
  FormField,
  MoveDirection,
  PageData,
  PDFDocumentPermissions,
  PDFMetadata,
  PDFOutlineItem,
  PreservedSourceAnnotationRef,
  Tool,
  SidebarTab,
  RightPanelTab,
} from "@/types";

export interface PdfOwnerUnlockResult {
  ok: boolean;
  status:
    | "unlocked"
    | "already_unlocked"
    | "not_restricted"
    | "no_document"
    | "incorrect_password"
    | "missing_encrypt_dictionary"
    | "unsupported_encryption";
  unlocked: boolean;
  permissions: PDFDocumentPermissions;
  sourcePermissions: PDFDocumentPermissions;
  preserveOwnerRestrictionsOnSave: boolean;
  reason?: string;
}

export type EditorToolStyleKey =
  | "penStyle"
  | "highlightStyle"
  | "commentStyle"
  | "freetextStyle"
  | "shapeStyle"
  | "stampStyle";

export type EditorToolStyles = {
  [K in EditorToolStyleKey]: NonNullable<EditorState[K]>;
};

export interface EditorActions {
  editAttachments: (
    source: import("@legir/pdf-model").PdfAttachmentInfo[],
    edit: import("./slices/attachmentSlice").AttachmentEdit,
  ) => void;
  pasteControl: (
    clipboard: ControlClipboardPayload,
    target?: ControlPasteTarget,
  ) => boolean;
  duplicateControls: (ids: string[], dx: number, dy: number) => void;
  setSelectedPageIds: (ids: string[]) => void;
  rotatePages: (ids: string[], degrees: number) => void;
  resizePages: (
    ids: string[],
    options: import("@legir/pdf-model").PageResizeOptions,
  ) => void;
  cropPages: (
    ids: string[],
    margins: import("@legir/pdf-model").PageCropMargins,
    options?: { reset?: boolean },
  ) => void;
  resetPageCrop: (ids: string[]) => void;
  deletePages: (ids: string[]) => void;
  movePages: (ids: string[], beforeIndex: number) => void;
  duplicatePages: (ids: string[]) => void;
  addBlankPages: (options: {
    width: number;
    height: number;
    count: number;
    at: number;
  }) => void;
  insertPdfPages: (
    payload: import("./slices/pageEditingSlice").ImportedPages,
    at: number,
  ) => void;
  setState: (
    updates:
      Partial<EditorState> | ((prev: EditorState) => Partial<EditorState>),
  ) => void;
  withProcessing: <T>(
    status: string | null | undefined,
    fn: () => Promise<T>,
  ) => Promise<T>;
  setProcessingStatus: (status: string | null) => void;
  setUiState: (
    updates:
      Partial<EditorUiState> | ((prev: EditorState) => Partial<EditorUiState>),
  ) => void;
  resetUiState: () => void;
  openSidebar: (tab?: SidebarTab) => void;
  closeSidebar: () => void;
  toggleSidebar: () => void;
  openRightPanel: (tab?: RightPanelTab) => void;
  closeRightPanel: () => void;
  toggleRightPanel: () => void;
  closeFloatingPanels: () => void;
  setPanelFloating: (isFloating: boolean) => void;
  syncPanelSelection: (previousSelectedId: string | null) => void;
  updateToolStyle: <K extends EditorToolStyleKey>(
    kind: K,
    patch: Partial<EditorToolStyles[K]>,
  ) => void;
  setScale: (scale: number) => void;
  setPageThumbnailScale: (scale: number) => void;
  rotateView: (direction: "clockwise" | "counterclockwise") => void;
  resetViewRotation: () => void;
  zoomBy: (factor: number) => void;
  fitToScale: (scale: number) => void;
  setPageLayout: (layout: EditorState["pageLayout"]) => void;
  setPageFlow: (flow: EditorState["pageFlow"]) => void;
  setEditorMode: (mode: EditorState["mode"], defaultTool: Tool) => void;
  setEditorFullscreen: (isFullscreen: boolean) => void;
  beginTemporaryPan: () => Tool | null;
  endTemporaryPan: (previousTool: Tool | null) => void;
  setOptions: (
    updates: Partial<AppOptions> | ((prev: AppOptions) => Partial<AppOptions>),
  ) => void;
  warmupThumbnails: (workerService?: PDFWorkerService) => void;
  cancelThumbnailWarmup: () => void;
  deferThumbnailWarmup: () => void;
  refreshThumbnails: (immediate?: boolean) => void;
  setThumbnailViewport: (
    owner: symbol,
    pageIds: readonly string[] | null,
  ) => void;
  removeThumbnailViewport: (owner: symbol) => void;
  holdThumbnailImages: () => () => void;
  loadDocument: (data: {
    pdfFile: File | null;
    pdfBytes: Uint8Array;
    pages: PageData[];
    fields: FormField[];
    annotations: Annotation[];
    preservedSourceAnnotations: PreservedSourceAnnotationRef[];
    outline: PDFOutlineItem[];
    documentLoadState?: EditorState["documentLoadState"];
    documentLoadError?: EditorState["documentLoadError"];
    metadata: PDFMetadata;
    documentPermissions: EditorState["documentPermissions"];
    sourceDocumentPermissions?: EditorState["sourceDocumentPermissions"];
    filename: string;
    scale: number;
    saveTarget: EditorState["saveTarget"] | null;
  }) => void;
  updateMetadata: (updates: Partial<PDFMetadata>) => void;
  unlockPdfOwnerRestrictions: (
    password: string,
    options?: { preserveOwnerRestrictionsOnSave?: boolean },
  ) => Promise<PdfOwnerUnlockResult>;
  addField: (field: FormField) => void;
  updateSelectedControlProperty: (
    key: ControlPropertyKey,
    value: ControlPropertyValue,
    checkpoint?: boolean,
  ) => boolean;
  updateField: (id: string, updates: Partial<FormField>) => void;
  resetFieldToDefault: (id: string) => void;
  moveSelectedControl: (
    direction: MoveDirection,
    isFast?: boolean,
    checkpoint?: boolean,
  ) => void;
  reorderControlLayer: (id: string, move: ControlLayerMove) => void;
  addAnnotation: (annotation: Annotation, opts?: { select?: boolean }) => void;
  addAnnotations: (
    annotations: Annotation[],
    opts?: { select?: boolean },
  ) => void;
  updateAnnotation: (id: string, updates: Partial<Annotation>) => void;
  addAnnotationReply: (annotationId: string, reply: AnnotationReply) => void;
  updateAnnotationReply: (
    annotationId: string,
    replyId: string,
    updates: Partial<AnnotationReply>,
  ) => void;
  deleteAnnotationReply: (annotationId: string, replyId: string) => void;
  deleteAnnotation: (id: string) => void;
  deleteSelection: () => void;
  selectControl: (
    id: string | null,
    intent?: "replace" | "toggle" | "preserve",
  ) => void;
  translateSelectedControls: (
    dx: number,
    dy: number,
    checkpoint?: boolean,
  ) => void;
  setTool: (tool: Tool) => void;
  saveCheckpoint: () => void;
  undo: () => void;
  redo: () => void;
  openDialog: (name: DialogName) => void;
  closeDialog: () => void;
  setKeys: (keys: Partial<EditorState["keys"]>) => void;
  resetDocument: () => void;
  setPageTranslateParagraphCandidates: (
    candidates: EditorState["pageTranslateParagraphCandidates"],
  ) => void;
  clearPageTranslateParagraphCandidates: () => void;
  removePageTranslateParagraphCandidatesByPageIndex: (
    pageIndex: number,
  ) => void;
  setSelectedPageTranslateParagraphIds: (ids: string[]) => void;
  selectPageTranslateParagraphId: (
    id: string,
    opts?: { additive?: boolean },
  ) => void;
  toggleExcludeSelectedPageTranslateParagraphs: () => void;
  mergeSelectedPageTranslateParagraphs: () => void;
  deleteSelectedPageTranslateParagraphs: () => void;
  setAllFreetextFlatten: (flatten: boolean) => void;
}

export type EditorStore = EditorState & EditorActions;

export type EditorStoreStateCreator = StateCreator<
  EditorStore,
  [],
  [],
  EditorStore
>;
export type EditorStoreSet = Parameters<EditorStoreStateCreator>[0];
export type EditorStoreGet = Parameters<EditorStoreStateCreator>[1];
export type EditorStoreSlice<T> = (
  set: EditorStoreSet,
  get: EditorStoreGet,
) => T;
