import type { ReactNode } from "react";
import { slugifyHeading } from "@/lib/legal";

/**
 * XSS-safe pure React text/markdown renderer.
 * Supports ## / ### headings (even followed by a single newline), bullet lists,
 * **bold**, and `inline code`. NEVER uses dangerouslySetInnerHTML or raw HTML.
 */
export function SafeMarkdown({
  text,
  withHeadingIds = false,
}: {
  text: string;
  withHeadingIds?: boolean;
}) {
  const usedIds = new Map<string, number>();
  const nextHeadingId = (raw: string) => {
    const slug = slugifyHeading(raw);
    const count = usedIds.get(slug) ?? 0;
    usedIds.set(slug, count + 1);
    return count === 0 ? slug : `${slug}-${count + 1}`;
  };

  // Parse line-by-line so headings followed by a single newline still render cleanly
  const rawLines = text.split(/\r?\n/);
  const blocks: Array<
    | { kind: "h2" | "h3"; text: string }
    | { kind: "ul"; items: string[] }
    | { kind: "p"; lines: string[] }
  > = [];

  let pLines: string[] = [];
  let ulItems: string[] = [];

  const flushP = () => {
    if (pLines.length > 0) {
      blocks.push({ kind: "p", lines: pLines });
      pLines = [];
    }
  };
  const flushUl = () => {
    if (ulItems.length > 0) {
      blocks.push({ kind: "ul", items: ulItems });
      ulItems = [];
    }
  };

  for (const raw of rawLines) {
    const line = raw.trim();
    if (!line) {
      flushP();
      flushUl();
      continue;
    }
    if (line.startsWith("### ")) {
      flushP();
      flushUl();
      blocks.push({ kind: "h3", text: line.slice(4).trim() });
      continue;
    }
    if (line.startsWith("## ")) {
      flushP();
      flushUl();
      blocks.push({ kind: "h2", text: line.slice(3).trim() });
      continue;
    }
    if (line.startsWith("- ") || line.startsWith("* ")) {
      flushP();
      ulItems.push(line.slice(2).trim());
      continue;
    }
    flushUl();
    pLines.push(line);
  }
  flushP();
  flushUl();

  return (
    <div className="space-y-4 text-sm sm:text-base leading-relaxed text-ivory-muted">
      {blocks.map((block, bIdx) => {
        if (block.kind === "ul") {
          return (
            <ul key={bIdx} className="space-y-2 pl-5 list-disc marker:text-brass">
              {block.items.map((item, lIdx) => (
                <li key={lIdx}>{renderInline(item)}</li>
              ))}
            </ul>
          );
        }
        if (block.kind === "h2" || block.kind === "h3") {
          const HeadingTag = block.kind;
          return (
            <HeadingTag
              key={bIdx}
              id={withHeadingIds ? nextHeadingId(block.text) : undefined}
              className={
                block.kind === "h2"
                  ? "scroll-mt-24 font-display text-xl text-ivory pt-3"
                  : "scroll-mt-24 font-display text-lg text-ivory pt-2"
              }
            >
              {block.text}
            </HeadingTag>
          );
        }
        if (block.kind !== "p") return null;
        return (
          <p key={bIdx} className="text-ivory/85">
            {block.lines.map((line, lIdx) => (
              <span key={lIdx}>
                {lIdx > 0 ? <br /> : null}
                {renderInline(line)}
              </span>
            ))}
          </p>
        );
      })}
    </div>
  );
}

function renderInline(line: string): ReactNode[] {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-ivory">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code key={idx} className="bg-surface-elevated border border-line px-1.5 py-0.5 text-xs text-brand-ink font-mono">
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}
