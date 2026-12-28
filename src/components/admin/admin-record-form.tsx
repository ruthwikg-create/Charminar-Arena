"use client";

import { useState } from "react";
import { Code2, Eye, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SafeMarkdown } from "@/components/ui/safe-markdown";
import { buildYouTubeThumbUrl, parseYouTubeVideoId } from "@/lib/youtube";
import {
  cropImageFileToPreset,
  formatAspectRatioLabel,
  IMAGE_CROP_SPECS,
  isSquareImageRatio,
  readImageFileDimensions,
  type ImageCropPreset,
} from "@/lib/image-crop";
import { AvatarCropModal } from "@/components/players/avatar-crop-modal";
import {
  ADMIN_FIELD_SCHEMAS,
  type FieldDef,
  type RelationKey,
} from "@/components/admin/admin-schemas";
import { getBadgeCategory } from "@/lib/badges";
import { formatKdRatio } from "@/lib/player-meta";
import { resolvePlayerTitle } from "@/lib/titles";

export interface RelationOption {
  id: string;
  label: string;
  /** Raw related record, used for mention-style auto-fill. */
  data?: Record<string, unknown>;
}

export type RelationOptionsMap = Record<RelationKey, RelationOption[]>;

const BADGE_GROUP_LABELS: Record<string, string> = {
  role: "Roles",
  weapon: "Weapon Roles",
  achievement: "Achievements",
  custom: "Custom",
};

/** Group relation options into `<optgroup>`s by a field on the related record. */
function groupRelationOptions(
  opts: RelationOption[],
  groupBy: string,
): Array<[string, RelationOption[]]> {
  const buckets = new Map<string, RelationOption[]>();
  for (const opt of opts) {
    const raw = opt.data?.[groupBy];
    const key =
      groupBy === "category"
        ? BADGE_GROUP_LABELS[String(raw)] ?? getBadgeCategory(String(raw ?? "")).label
        : String(raw ?? "Other");
    const list = buckets.get(key);
    if (list) list.push(opt);
    else buckets.set(key, [opt]);
  }
  return [...buckets.entries()];
}

function toDatetimeLocalValue(raw: unknown): string {
  if (typeof raw !== "string" || !raw) return "";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function AdminRecordForm({
  tab,
  editingId,
  value,
  onChange,
  onSubmit,
  onCancel,
  relations,
  fieldErrors,
  onUploadFile,
  saving,
}: {
  tab: string;
  editingId: string | null;
  value: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
  onSubmit: (payload: Record<string, unknown>) => Promise<void>;
  onCancel: () => void;
  relations: RelationOptionsMap;
  fieldErrors: Record<string, string[] | undefined>;
  onUploadFile: (file: File, options?: { requireSquare?: boolean }) => Promise<string | null>;
  saving: boolean;
}) {
  const fields = ADMIN_FIELD_SCHEMAS[tab] ?? [];
  const [jsonMode, setJsonMode] = useState(false);
  const [jsonText, setJsonText] = useState("");
  const [jsonError, setJsonError] = useState("");
  const [inlineJsonErrors, setInlineJsonErrors] = useState<Record<string, string>>({});
  const [previewMdField, setPreviewMdField] = useState<string | null>(null);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState<Record<string, { kind: "ok" | "err"; text: string }>>({});
  const [tagDrafts, setTagDrafts] = useState<Record<string, string>>({});
  const [avatarCropPending, setAvatarCropPending] = useState<{
    fieldName: string;
    file: File;
  } | null>(null);

  const setField = (name: string, nextVal: unknown) => {
    onChange({ ...value, [name]: nextVal });
  };

  const toggleJsonMode = () => {
    if (!jsonMode) {
      setJsonText(JSON.stringify(value, null, 2));
      setJsonError("");
      setJsonMode(true);
    } else {
      try {
        const parsed = JSON.parse(jsonText) as Record<string, unknown>;
        onChange(parsed);
        setJsonError("");
        setJsonMode(false);
      } catch {
        setJsonError("Fix JSON syntax before switching back to Form view.");
      }
    }
  };

  const handleSaveClick = async (e: React.FormEvent) => {
    e.preventDefault();
    setJsonError("");
    if (jsonMode) {
      try {
        const parsed = JSON.parse(jsonText) as Record<string, unknown>;
        await onSubmit(parsed);
      } catch {
        setJsonError("Invalid JSON syntax. Fix before saving.");
      }
      return;
    }
    const badJsonFields = Object.entries(inlineJsonErrors).filter(([, msg]) => Boolean(msg));
    if (badJsonFields.length > 0) {
      setJsonError(`Fix invalid JSON in: ${badJsonFields.map(([k]) => k).join(", ")}`);
      return;
    }
    await onSubmit(value);
  };

  const finishUpload = async (
    fieldName: string,
    uploadTarget: File,
    cropSummary: string,
    requireSquare: boolean,
  ) => {
    setUploadingField(fieldName);
    try {
      const url = await onUploadFile(uploadTarget, { requireSquare });
      if (url) {
        setField(fieldName, url);
        if (cropSummary) {
          setUploadNotice((cur) => ({
            ...cur,
            [fieldName]: { kind: "ok", text: cropSummary },
          }));
        }
      } else {
        setUploadNotice((cur) => ({
          ...cur,
          [fieldName]: {
            kind: "err",
            text: "Upload failed. Check the error banner above and try again.",
          },
        }));
      }
    } finally {
      setUploadingField(null);
    }
  };

  const handleFilePick = async (
    fieldName: string,
    file: File | undefined,
    imageSpec?: ImageCropPreset,
  ) => {
    if (!file) return;
    setUploadNotice((cur) => {
      const next = { ...cur };
      delete next[fieldName];
      return next;
    });
    try {
      if (imageSpec === "avatar") {
        const dims = await readImageFileDimensions(file);
        if (!isSquareImageRatio(dims.width, dims.height)) {
          const ratio = formatAspectRatioLabel(dims.width, dims.height);
          setUploadNotice((cur) => ({
            ...cur,
            [fieldName]: {
              kind: "err",
              text: `Profile photo must be 1:1 square (got ${dims.width}×${dims.height}, ${ratio}). Drag or slide the crop box to make it 1:1.`,
            },
          }));
          setAvatarCropPending({ fieldName, file });
          return;
        }
      }
      setUploadingField(fieldName);
      let uploadTarget = file;
      let cropSummary = "";
      if (imageSpec) {
        const processed = await cropImageFileToPreset(file, imageSpec);
        uploadTarget = processed.file;
        cropSummary = processed.summary;
      }
      await finishUpload(fieldName, uploadTarget, cropSummary, imageSpec === "avatar");
    } catch (err) {
      setUploadingField(null);
      setUploadNotice((cur) => ({
        ...cur,
        [fieldName]: {
          kind: "err",
          text: err instanceof Error ? err.message : "Could not process selected image.",
        },
      }));
    }
  };

  const renderField = (field: FieldDef) => {
    const raw = value[field.name];
    const errs = fieldErrors[field.name];

    const labelEl = (
      <div className="flex items-center justify-between gap-2">
        <label className="text-[10px] font-bold uppercase tracking-[0.2em] text-brass">
          {field.label}
          {field.required ? <span className="text-lac-bright ml-1">*</span> : null}
        </label>
        {field.kind === "markdown" ? (
          <button
            type="button"
            onClick={() => setPreviewMdField((cur) => (cur === field.name ? null : field.name))}
            className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-teal-bright hover:underline cursor-pointer"
          >
            <Eye className="h-3 w-3" /> {previewMdField === field.name ? "Edit" : "Preview"}
          </button>
        ) : null}
      </div>
    );

    const errEl =
      errs && errs.length > 0 ? (
        <p className="text-[11px] text-danger">{errs.join(" ")}</p>
      ) : null;
    const helpEl = field.help ? (
      <p className="text-[11px] text-ivory-muted">{field.help}</p>
    ) : null;

    if (field.kind === "boolean") {
      return (
        <label
          key={field.name}
          className="flex items-center justify-between gap-3 border brass-hairline bg-night px-3.5 py-2.5 cursor-pointer"
        >
          <span className="text-xs font-semibold uppercase tracking-wider text-ivory">
            {field.label}
          </span>
          <input
            type="checkbox"
            checked={Boolean(raw)}
            onChange={(e) => setField(field.name, e.target.checked)}
            className="h-4 w-4 accent-brass"
          />
        </label>
      );
    }

    if (tab === "players" && field.name === "title") {
      const currentTitle = typeof raw === "string" ? raw : "";
      const isPreset = (field.options ?? []).some((opt) => opt.value === currentTitle);
      const resolved = resolvePlayerTitle(currentTitle);
      return (
        <div key={field.name} className={`space-y-1.5 ${field.fullWidth ? "sm:col-span-2" : ""}`}>
          {labelEl}
          <div className="grid gap-2 sm:grid-cols-2">
            <select
              value={isPreset ? currentTitle : ""}
              onChange={(e) => setField(field.name, e.target.value || null)}
              className="input-ds h-10 py-0"
            >
              {(field.options ?? []).map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <input
              type="text"
              maxLength={60}
              value={currentTitle}
              placeholder="Or type custom title (e.g. MVP Season 1)"
              onChange={(e) => setField(field.name, e.target.value === "" ? null : e.target.value)}
              className="input-ds h-10"
            />
          </div>
          {resolved ? (
            <div className="pt-1 flex items-center gap-2 text-[11px] text-ivory-muted">
              <span>Preview:</span>
              <span
                className="inline-flex items-center border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                style={{
                  color: `var(--badge-${resolved.tone}-fg)`,
                  borderColor: `var(--badge-${resolved.tone}-border)`,
                  backgroundColor: `var(--badge-${resolved.tone}-bg)`,
                }}
              >
                {resolved.label}
              </span>
            </div>
          ) : null}
          {helpEl}
          {errEl}
        </div>
      );
    }

    if (field.kind === "select") {
      return (
        <div key={field.name} className={`space-y-1.5 ${field.fullWidth ? "sm:col-span-2" : ""}`}>
          {labelEl}
          <select
            value={String(raw ?? field.defaultValue ?? "")}
            onChange={(e) => setField(field.name, e.target.value)}
            className="input-ds h-10 py-0"
          >
            {(field.options ?? []).map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          {helpEl}
          {errEl}
        </div>
      );
    }

    if (field.kind === "relation" && field.relation) {
      const opts = relations[field.relation] ?? [];
      return (
        <div key={field.name} className={`space-y-1.5 ${field.fullWidth ? "sm:col-span-2" : ""}`}>
          {labelEl}
          <select
            value={typeof raw === "string" ? raw : ""}
            onChange={(e) => {
              const nextId = e.target.value === "" ? (field.nullable ? null : "") : e.target.value;
              const patch: Record<string, unknown> = { [field.name]: nextId };
              if (field.autoFill && typeof nextId === "string" && nextId) {
                const picked = opts.find((o) => o.id === nextId);
                if (picked?.data) {
                  for (const [target, source] of Object.entries(field.autoFill)) {
                    const v = picked.data[source];
                    if (v !== undefined && v !== null) patch[target] = v;
                  }
                }
              }
              onChange({ ...value, ...patch });
            }}
            className="input-ds h-10 py-0"
          >
            <option value="">{field.nullable ? "— None —" : "— Select —"}</option>
            {field.groupBy
              ? groupRelationOptions(opts, field.groupBy).map(([group, list]) => (
                  <optgroup key={group} label={group}>
                    {list.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </optgroup>
                ))
              : opts.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
          </select>
          {helpEl}
          {errEl}
        </div>
      );
    }

    if (field.kind === "textarea" || field.kind === "markdown") {
      const isPreview = field.kind === "markdown" && previewMdField === field.name;
      return (
        <div key={field.name} className={`space-y-1.5 ${field.fullWidth ? "sm:col-span-2" : ""}`}>
          {labelEl}
          {isPreview ? (
            <div className="min-h-[120px] border brass-hairline bg-night p-4">
              <SafeMarkdown text={String(raw ?? "")} />
            </div>
          ) : (
            <textarea
              rows={field.kind === "markdown" ? 6 : 3}
              value={String(raw ?? "")}
              placeholder={field.placeholder}
              onChange={(e) => setField(field.name, e.target.value)}
              className="input-ds"
            />
          )}
          {helpEl}
          {errEl}
        </div>
      );
    }

    if (field.kind === "image") {
      const imgUrl = typeof raw === "string" ? raw : "";
      const spec = field.imageSpec ? IMAGE_CROP_SPECS[field.imageSpec] : null;
      const notice = uploadNotice[field.name];
      return (
        <div key={field.name} className={`space-y-1.5 ${field.fullWidth ? "sm:col-span-2" : ""}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            {labelEl}
            {spec ? (
              <span className="rounded border border-brand/70 bg-brand-tint px-2 py-0.5 text-[10px] font-mono font-semibold text-brand-strong">
                Required: {spec.width}×{spec.height} ({spec.ratioLabel}) · auto-
                {spec.mode === "contain" ? "fitted" : "cropped"}
              </span>
            ) : null}
          </div>
          {spec ? <p className="text-[11px] text-ivory-muted">{spec.note}</p> : null}
          {helpEl}
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={imgUrl}
              placeholder={field.placeholder ?? "https://... or /img/..."}
              onChange={(e) =>
                setField(field.name, e.target.value === "" && field.nullable ? null : e.target.value)
              }
              className="input-ds flex-1"
            />
            <label className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-md border border-fg/40 bg-night px-4 text-[11px] font-bold uppercase tracking-wider text-ivory hover:border-brass cursor-pointer">
              <Upload className="h-3.5 w-3.5 text-brass" />
              {uploadingField === field.name ? "Resizing & uploading..." : "Upload"}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const picked = e.target.files?.[0];
                  e.target.value = "";
                  void handleFilePick(field.name, picked, field.imageSpec);
                }}
              />
            </label>
          </div>
          {notice ? (
            <p
              className={`text-[11px] font-medium ${
                notice.kind === "ok" ? "text-success" : "text-danger"
              }`}
            >
              {notice.text}
            </p>
          ) : null}
          {imgUrl ? (
            <div className="mt-1.5 inline-block overflow-hidden rounded border brass-hairline bg-surface-stage">
              <img
                src={imgUrl}
                alt="Preview"
                className={
                  spec?.ratioLabel === "16:9"
                    ? "h-24 aspect-[16/9] object-cover object-[50%_20%]"
                    : spec?.ratioLabel === "1:1"
                      ? "h-20 w-20 object-contain"
                      : "h-20 w-auto max-w-full object-contain"
                }
              />
            </div>
          ) : null}
          {errEl}
        </div>
      );
    }

    if (field.kind === "youtube") {
      const urlStr = String(raw ?? "");
      const ytId = parseYouTubeVideoId(urlStr);
      return (
        <div key={field.name} className={`space-y-1.5 ${field.fullWidth ? "sm:col-span-2" : ""}`}>
          {labelEl}
          <input
            type="url"
            value={urlStr}
            placeholder={field.placeholder}
            onChange={(e) => setField(field.name, e.target.value)}
            className="input-ds"
          />
          {ytId ? (
            <div className="flex items-center gap-3 border border-teal/40 bg-success-bg p-2 text-xs text-teal-bright">
              <img
                src={buildYouTubeThumbUrl(ytId)}
                alt="YouTube thumbnail preview"
                className="h-12 w-20 object-cover border brass-hairline"
              />
              <span className="font-mono">Valid YouTube ID: {ytId}</span>
            </div>
          ) : urlStr ? (
            <p className="text-[11px] text-danger">
              Only valid HTTPS YouTube links (`youtube.com` / `youtu.be`) are allowed.
            </p>
          ) : null}
          {errEl}
        </div>
      );
    }

    if (field.kind === "tags") {
      const arr = Array.isArray(raw) ? raw.map(String) : [];
      const draftKey = `${editingId ?? "new"}:${field.name}`;
      const inputVal = tagDrafts[draftKey] ?? arr.join(", ");
      const parseTags = (txt: string) =>
        txt
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
      return (
        <div key={field.name} className={`space-y-1.5 ${field.fullWidth ? "sm:col-span-2" : ""}`}>
          {labelEl}
          <input
            type="text"
            value={inputVal}
            placeholder={field.placeholder ?? "season-1, mvp, finals"}
            onChange={(e) => {
              const txt = e.target.value;
              setTagDrafts((cur) => ({ ...cur, [draftKey]: txt }));
              setField(field.name, parseTags(txt));
            }}
            onBlur={() => {
              setTagDrafts((cur) => {
                const next = { ...cur };
                delete next[draftKey];
                return next;
              });
            }}
            className="input-ds"
          />
          {arr.length > 0 ? (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {arr.map((t) => (
                <span
                  key={t}
                  className="border border-brand/50 bg-brand-tint px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand-strong"
                >
                  {t}
                </span>
              ))}
            </div>
          ) : null}
          {helpEl}
          {errEl}
        </div>
      );
    }

    if (field.kind === "modes") {
      const selected = new Set(Array.isArray(raw) ? raw.map(String) : []);
      return (
        <div key={field.name} className="space-y-1.5">
          {labelEl}
          <div className="flex flex-wrap gap-2">
            {(["solo", "duo", "squad"] as const).map((m) => (
              <label
                key={m}
                className="inline-flex items-center gap-1.5 border brass-hairline bg-night px-3 py-2 text-xs uppercase cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={selected.has(m)}
                  onChange={(e) => {
                    const next = new Set(selected);
                    if (e.target.checked) next.add(m);
                    else next.delete(m);
                    setField(field.name, [...next]);
                  }}
                  className="accent-brass"
                />
                {m}
              </label>
            ))}
          </div>
          {errEl}
        </div>
      );
    }

    if (field.kind === "json") {
      const display = typeof raw === "string" ? raw : JSON.stringify(raw ?? {}, null, 2);
      const localErr = inlineJsonErrors[field.name];
      return (
        <div key={field.name} className={`space-y-1.5 ${field.fullWidth ? "sm:col-span-2" : ""}`}>
          {labelEl}
          <textarea
            rows={4}
            value={display}
            onChange={(e) => {
              const txt = e.target.value;
              try {
                const parsed = JSON.parse(txt);
                setInlineJsonErrors((cur) => ({ ...cur, [field.name]: "" }));
                setField(field.name, parsed);
              } catch {
                // Keep raw string visible and surface clear error so Save cannot submit stale JSON
                setInlineJsonErrors((cur) => ({ ...cur, [field.name]: "Invalid JSON syntax." }));
                setField(field.name, txt);
              }
            }}
            className="input-ds font-mono text-xs"
          />
          {localErr ? <p className="text-[11px] text-danger">{localErr}</p> : null}
          {errEl}
        </div>
      );
    }

    if (field.kind === "datetime") {
      return (
        <div key={field.name} className="space-y-1.5">
          {labelEl}
          <input
            type="datetime-local"
            value={toDatetimeLocalValue(raw)}
            onChange={(e) => {
              if (!e.target.value) {
                setField(field.name, field.nullable ? null : "");
              } else {
                const parsed = new Date(e.target.value);
                setField(field.name, Number.isNaN(parsed.getTime()) ? e.target.value : parsed.toISOString());
              }
            }}
            className="input-ds"
          />
          {errEl}
        </div>
      );
    }

    if (field.kind === "number") {
      return (
        <div key={field.name} className="space-y-1.5">
          {labelEl}
          <input
            type="number"
            step="any"
            value={raw === null || raw === undefined ? "" : String(raw)}
            onChange={(e) => {
              if (e.target.value === "") {
                setField(field.name, field.nullable ? null : 0);
              } else {
                setField(field.name, Number(e.target.value));
              }
            }}
            className="input-ds tabular-nums"
          />
          {errEl}
        </div>
      );
    }

    return (
      <div key={field.name} className={`space-y-1.5 ${field.fullWidth ? "sm:col-span-2" : ""}`}>
        {labelEl}
        <input
          type="text"
          value={String(raw ?? "")}
          placeholder={field.placeholder}
          onChange={(e) =>
            setField(field.name, e.target.value === "" && field.nullable ? null : e.target.value)
          }
          className="input-ds"
        />
        {helpEl}
        {errEl}
      </div>
    );
  };

  return (
    <form onSubmit={(e) => void handleSaveClick(e)} className="panel-ds p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b brass-hairline pb-3">
        <h2 className="font-display text-base text-ivory">
          {editingId ? `Edit ${tab.replaceAll("_", " ")}` : `Create / Update ${tab.replaceAll("_", " ")}`}
        </h2>
        <button
          type="button"
          onClick={toggleJsonMode}
          className="inline-flex items-center gap-1.5 border border-line px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-ivory-muted hover:border-brass hover:text-ivory cursor-pointer"
        >
          <Code2 className="h-3 w-3 text-brass" />
          {jsonMode ? "Switch to Form" : "Advanced JSON"}
        </button>
      </div>

      {jsonMode ? (
        <div className="space-y-2">
          <textarea
            rows={10}
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
            aria-label="Record JSON payload"
            className="input-ds font-mono text-xs"
          />
          {jsonError ? <p className="text-xs text-danger">{jsonError}</p> : null}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">{fields.map(renderField)}</div>
          {tab === "players" ? (() => {
            const mp = Math.max(0, Number(value.matches_played) || 0);
            const wins = Math.max(0, Number(value.wins) || 0);
            const kills = Math.max(0, Number(value.kills) || 0);
            const deaths = Math.max(0, Number(value.deaths) || 0);
            const kd = formatKdRatio(kills, deaths);
            const winRate = mp > 0 ? `${Math.round((Math.min(wins, mp) / mp) * 100)}%` : "—";
            return (
              <div className="grid grid-cols-2 gap-2 border brass-hairline bg-night p-3 sm:grid-cols-5">
                <div>
                  <div className="text-[9px] font-bold uppercase tracking-wider text-ivory-muted">Games</div>
                  <div className="font-display text-lg font-black text-ivory tabular-nums">{mp}</div>
                </div>
                <div>
                  <div className="text-[9px] font-bold uppercase tracking-wider text-ivory-muted">Wins</div>
                  <div className="font-display text-lg font-black text-brass tabular-nums">{wins}</div>
                </div>
                <div>
                  <div className="text-[9px] font-bold uppercase tracking-wider text-ivory-muted">Kills</div>
                  <div className="font-display text-lg font-black text-teal-bright tabular-nums">{kills}</div>
                </div>
                <div>
                  <div className="text-[9px] font-bold uppercase tracking-wider text-ivory-muted">Deaths</div>
                  <div className="font-display text-lg font-black text-ivory tabular-nums">{deaths}</div>
                </div>
                <div>
                  <div className="text-[9px] font-bold uppercase tracking-wider text-ivory-muted">Live K/D · Win%</div>
                  <div className="font-display text-lg font-black text-brass tabular-nums">
                    {kd} <span className="text-[10px] font-normal text-ivory-muted">· {winRate}</span>
                  </div>
                </div>
              </div>
            );
          })() : null}
        </>
      )}

      <div className="flex flex-wrap gap-2 pt-2">
        <Button type="submit" variant="brass" size="sm" disabled={saving}>
          {saving ? "Saving..." : editingId ? "Save Changes" : "Create Record"}
        </Button>
        {editingId ? (
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            Cancel Edit
          </Button>
        ) : null}
      </div>
      {avatarCropPending ? (
        <AvatarCropModal
          file={avatarCropPending.file}
          onCancel={() => {
            const fieldName = avatarCropPending.fieldName;
            setAvatarCropPending(null);
            setUploadNotice((cur) => ({
              ...cur,
              [fieldName]: {
                kind: "err",
                text: "Upload cancelled. Profile photos must use a 1:1 square ratio.",
              },
            }));
          }}
          onConfirm={(croppedFile, summary) => {
            const fieldName = avatarCropPending.fieldName;
            setAvatarCropPending(null);
            void finishUpload(fieldName, croppedFile, summary, true);
          }}
        />
      ) : null}
    </form>
  );
}
