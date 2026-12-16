import { describe, expect, test, vi } from "vitest";

vi.mock("node:dns/promises", () => ({
  lookup: vi.fn(async (host: string) => {
    const map: Record<string, string> = {
      "public.test": "93.184.216.34",
      "internal.test": "10.0.0.5",
      "local.test": "127.0.0.1",
      "v6.test": "::1",
    };
    if (!map[host]) throw new Error("ENOTFOUND");
    return [{ address: map[host], family: map[host].includes(":") ? 6 : 4 }];
  }),
}));

import {
  ConvertError,
  isBlockedIp,
  parseHttpUrl,
  safeFetchHtml,
} from "@/lib/url-guard";

describe("parseHttpUrl", () => {
  test.each(["", "not a url", "ftp://a.com", "file:///etc/passwd", "javascript:alert(1)"])(
    "%j 는 거부한다",
    (v) => expect(parseHttpUrl(v)).toBeNull(),
  );
  test("http와 https는 허용한다", () => {
    expect(parseHttpUrl(" https://a.com/x ")?.hostname).toBe("a.com");
    expect(parseHttpUrl("http://a.com")).not.toBeNull();
  });
});

describe("isBlockedIp (기준 11)", () => {
  test.each([
    "127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1",
    "169.254.169.254", "0.0.0.0", "100.64.0.1", "::1", "::", "fe80::1",
    "fc00::1", "fd12::1", "::ffff:127.0.0.1", "::ffff:7f00:1",
  ])("%s 는 차단한다", (ip) => expect(isBlockedIp(ip)).toBe(true));
  test.each(["93.184.216.34", "8.8.8.8", "172.32.0.1", "2606:4700::1111"])(
    "%s 는 허용한다",
    (ip) => expect(isBlockedIp(ip)).toBe(false),
  );
});

function res(status: number, body = "", headers: Record<string, string> = {}) {
  return new Response(body, { status, headers });
}

describe("safeFetchHtml", () => {
  test("loopback 주소를 직접 요청하면 거부한다", async () => {
    const f = vi.fn();
    await expect(
      safeFetchHtml(new URL("http://127.0.0.1/"), f as unknown as typeof fetch),
    ).rejects.toBeInstanceOf(ConvertError);
    await expect(
      safeFetchHtml(new URL("http://[::1]/"), f as unknown as typeof fetch),
    ).rejects.toBeInstanceOf(ConvertError);
    await expect(
      safeFetchHtml(new URL("http://local.test/"), f as unknown as typeof fetch),
    ).rejects.toBeInstanceOf(ConvertError);
    expect(f).not.toHaveBeenCalled();
  });

  test("사설망으로 리다이렉트되면 거부하고 두 번째 요청을 보내지 않는다", async () => {
    const f = vi.fn(async () => res(302, "", { location: "http://internal.test/admin" }));
    await expect(
      safeFetchHtml(new URL("http://public.test/"), f as unknown as typeof fetch),
    ).rejects.toThrow("내부 주소");
    expect(f).toHaveBeenCalledTimes(1);
  });

  test("공개 주소는 리다이렉트를 따라가 HTML을 돌려준다", async () => {
    const f = vi
      .fn()
      .mockResolvedValueOnce(res(301, "", { location: "/final" }))
      .mockResolvedValueOnce(res(200, "<p>hi</p>"));
    const out = await safeFetchHtml(new URL("http://public.test/"), f as unknown as typeof fetch);
    expect(out.html).toBe("<p>hi</p>");
    expect(out.finalUrl.pathname).toBe("/final");
  });

  test("응답이 상한을 넘으면 거부한다", async () => {
    const big = "x".repeat(5 * 1024 * 1024 + 1);
    const f = vi.fn(async () => res(200, big));
    await expect(
      safeFetchHtml(new URL("http://public.test/"), f as unknown as typeof fetch),
    ).rejects.toThrow("너무 큽니다");
  });

  test("찾을 수 없는 호스트는 접속 실패다", async () => {
    await expect(
      safeFetchHtml(new URL("http://nope.test/"), vi.fn() as unknown as typeof fetch),
    ).rejects.toMatchObject({ code: "fetch_failed" });
  });
});

test("Content-Type의 charset으로 본문을 디코딩한다", async () => {
  const bytes = new Uint8Array([0xb0, 0xa1]); // EUC-KR '가'
  const f = vi.fn(async () =>
    new Response(bytes, { status: 200, headers: { "content-type": "text/html; charset=euc-kr" } }),
  );
  const out = await safeFetchHtml(new URL("http://public.test/"), f as unknown as typeof fetch);
  expect(out.html).toBe("가");
});

test("잘못된 Location 헤더는 접속 실패로 처리한다", async () => {
  const f = vi.fn(async () => res(302, "", { location: "http://[bad" }));
  await expect(
    safeFetchHtml(new URL("http://public.test/"), f as unknown as typeof fetch),
  ).rejects.toMatchObject({ code: "fetch_failed" });
});
