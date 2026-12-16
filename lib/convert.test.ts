import { expect, test, vi } from "vitest";

vi.mock("node:dns/promises", () => ({
  lookup: vi.fn(async () => [{ address: "93.184.216.34", family: 4 }]),
}));

import { convertUrl } from "@/lib/convert";

const page = (body: string, head = "") =>
  `<!doctype html><html><head><title>Doc</title>${head}</head><body>${body}</body></html>`;
const fetcher = (html: string) =>
  vi.fn(async () => new Response(html, { status: 200 })) as unknown as typeof fetch;

test("defuddle로 제목, 저자, Markdown 본문을 추출한다 (기준 1)", async () => {
  const html = page(
    `<article><h1>File over app</h1><p>${"Digital artifacts last longer in file formats. ".repeat(20)}</p><p>Second paragraph with <strong>bold</strong> text and enough words to count as content for the extractor.</p></article>`,
    `<meta name="author" content="Steph Ango"><meta property="og:title" content="File over app">`,
  );
  const r = await convertUrl("https://example.com/file-over-app", fetcher(html));
  expect(r.title).toBe("File over app");
  expect(r.author).toBe("Steph Ango");
  expect(r.markdown).toContain("Digital artifacts last longer");
  expect(r.markdown).toContain("**bold**");
});

test("제목이 없으면 호스트를, 저자가 없으면 null을 쓴다", async () => {
  const html = `<html><body><article><p>${"Plain words in a paragraph. ".repeat(30)}</p></article></body></html>`;
  const r = await convertUrl("https://example.com/x", fetcher(html));
  expect(r.author).toBeNull();
  expect(r.title).toBeTruthy();
});

test("본문이 없는 페이지는 no_content다 (기준 3)", async () => {
  await expect(
    convertUrl("https://example.com/x", fetcher("<html><body></body></html>")),
  ).rejects.toMatchObject({ code: "no_content" });
});

test("http(s)가 아닌 입력은 invalid_url이다 (기준 3)", async () => {
  await expect(convertUrl("ftp://a.com")).rejects.toMatchObject({ code: "invalid_url" });
  await expect(convertUrl("")).rejects.toMatchObject({ code: "invalid_url" });
});
