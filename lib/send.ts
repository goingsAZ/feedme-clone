export const URL_LIMIT = 6000;

export type Target = "chatgpt" | "claude";

const BASES: Record<Target, string> = {
  chatgpt: "https://chatgpt.com/?q=",
  claude: "https://claude.ai/new?q=",
};
const BLANK: Record<Target, string> = {
  chatgpt: "https://chatgpt.com/",
  claude: "https://claude.ai/new",
};

export function composeText(prompt: string, markdown: string): string {
  const p = prompt.trim();
  return p ? `${p}\n\n${markdown}` : markdown;
}

/** 두 서비스 중 더 긴 주소 기준으로 한도를 판정한다. */
export function fitsInUrl(text: string): boolean {
  const longest = Math.max(...Object.values(BASES).map((b) => b.length));
  return longest + encodeURIComponent(text).length <= URL_LIMIT;
}

export function openUrl(target: Target, text: string): string {
  return fitsInUrl(text)
    ? BASES[target] + encodeURIComponent(text)
    : BLANK[target];
}

export function toFilename(title: string): string {
  const base = title
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 80);
  return `${base || "document"}.md`;
}
