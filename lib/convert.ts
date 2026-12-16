import { parseHTML } from "linkedom";
import { Defuddle } from "defuddle/node";

import { ConvertError, parseHttpUrl, safeFetchHtml } from "@/lib/url-guard";

export type ConvertResult = {
  markdown: string;
  title: string;
  author: string | null;
  published: string | null;
  host: string;
  url: string;
};

export async function convertUrl(
  input: string,
  fetchImpl?: typeof fetch,
): Promise<ConvertResult> {
  const target = parseHttpUrl(input);
  if (!target) {
    throw new ConvertError("invalid_url", "올바른 URL이 아닙니다.");
  }
  const { html, finalUrl } = await safeFetchHtml(target, fetchImpl);
  const { document } = parseHTML(html);
  let result;
  try {
    result = await Defuddle(document as unknown as Document, finalUrl.href, {
      markdown: true,
      useAsync: false,
    });
  } catch {
    throw new ConvertError("no_content", "본문을 추출하지 못했습니다.");
  }
  const markdown = (result.content ?? "").trim();
  if (!markdown) {
    throw new ConvertError("no_content", "본문을 추출하지 못했습니다.");
  }
  return {
    markdown,
    title: result.title?.trim() || finalUrl.hostname,
    author: result.author?.trim() || null,
    published: result.published?.trim() || null,
    host: finalUrl.hostname,
    url: finalUrl.href,
  };
}
