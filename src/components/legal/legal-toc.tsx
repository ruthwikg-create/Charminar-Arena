import type { MarkdownHeading } from "@/lib/legal";

export function LegalToc({ headings }: { headings: MarkdownHeading[] }) {
  if (headings.length < 2) return null;

  return (
    <nav aria-label="On this page" className="panel-ds p-5 space-y-2.5">
      <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-brass">
        Contents
      </div>
      <ul className="grid gap-1.5 sm:grid-cols-2 text-xs text-ivory-muted">
        {headings.map((h) => (
          <li key={h.id} className={h.level === 3 ? "pl-2" : ""}>
            <a
              href={`#${h.id}`}
              className="hover:text-brass transition-colors inline-flex items-center gap-2"
            >
              <span className="h-1 w-1 rounded-full bg-brass/60 shrink-0" />
              <span>{h.text}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
