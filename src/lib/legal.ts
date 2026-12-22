export interface MarkdownHeading {
  id: string;
  level: 2 | 3;
  text: string;
}

export function slugifyHeading(text: string): string {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 64);
  return base || "section";
}

export function extractMarkdownHeadings(markdown: string): MarkdownHeading[] {
  const lines = markdown.split(/\r?\n/);
  const used = new Map<string, number>();
  const headings: MarkdownHeading[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    let level: 2 | 3 | null = null;
    let text = "";
    if (line.startsWith("### ")) {
      level = 3;
      text = line.slice(4).trim();
    } else if (line.startsWith("## ")) {
      level = 2;
      text = line.slice(3).trim();
    }
    if (!level || !text) continue;
    const slug = slugifyHeading(text);
    const count = used.get(slug) ?? 0;
    used.set(slug, count + 1);
    headings.push({ id: count === 0 ? slug : `${slug}-${count + 1}`, level, text });
  }
  return headings;
}
