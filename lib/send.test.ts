import { expect, test } from "vitest";

import { composeText, fitsInUrl, openUrl, toFilename, URL_LIMIT } from "@/lib/send";

test("프롬프트는 빈 줄을 두고 본문 앞에 붙는다", () => {
  expect(composeText("요약해줘", "본문")).toBe("요약해줘\n\n본문");
  expect(composeText("  ", "본문")).toBe("본문");
});

test("짧은 글은 q에 프롬프트+빈 줄+본문이 들어간다 (기준 6)", () => {
  const text = composeText("요약해줘", "안녕 & 세계");
  for (const t of ["chatgpt", "claude"] as const) {
    const u = new URL(openUrl(t, text));
    expect(u.searchParams.get("q")).toBe(text);
  }
  expect(openUrl("chatgpt", text)).toMatch(/^https:\/\/chatgpt\.com\/\?q=/);
  expect(openUrl("claude", text)).toMatch(/^https:\/\/claude\.ai\/new\?q=/);
});

test("한도를 넘으면 q 없는 빈 채팅 주소를 쓴다 (기준 7)", () => {
  const text = "가".repeat(URL_LIMIT);
  expect(fitsInUrl(text)).toBe(false);
  expect(openUrl("chatgpt", text)).toBe("https://chatgpt.com/");
  expect(openUrl("claude", text)).toBe("https://claude.ai/new");
});

test("파일명은 .md로 끝나고 금지 문자를 뺀다 (기준 5)", () => {
  expect(toFilename('File: over/app?')).toBe("File-overapp.md");
  expect(toFilename("***")).toBe("document.md");
  expect(toFilename("")).toBe("document.md");
});
