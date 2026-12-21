import type { ReactNode } from "react";

/**
 * XSS-safe pure React text/markdown renderer.
 * NEVER uses dangerouslySetInnerHTML or executes/renders raw HTML.
 */
export function SafeMarkdown({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/);

  return (
    <div className="space-y-4 text-sm sm:text-base leading-relaxed text-ivory-muted">
      {blocks.map((block, bIdx) => {
        const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
        if (lines.length === 0) return null;

        if (lines.every((l) => l.startsWith("- ") || l.startsWith("* "))) {
          return (
            <ul key={bIdx} className="space-y-2 pl-5 list-disc marker:text-brass">
              {lines.map((line, lIdx) => (
                <li key={lIdx}>{renderInline(line.slice(2))}</li>
              ))}
            </ul>
          );
        }

        if (lines.length === 1 && lines[0]!.startsWith("### ")) {
          return (
            <h3 key={bIdx} className="font-display text-lg text-ivory pt-2">
              {lines[0]!.slice(4)}
            </h3>
          );
        }
        if (lines.length === 1 && lines[0]!.startsWith("## ")) {
          return (
            <h2 key={bIdx} className="font-display text-xl text-ivory pt-3">
              {lines[0]!.slice(3)}
            </h2>
          );
        }

        return (
          <p key={bIdx} className="text-ivory/85">
            {lines.map((line, lIdx) => (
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
        <code
          key={idx}
          className="rounded bg-white/10 px-1.5 py-0.5 text-xs text-brass font-mono"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}
