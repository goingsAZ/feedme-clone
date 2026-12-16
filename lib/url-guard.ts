import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

export type ConvertErrorCode =
  | "invalid_url"
  | "fetch_failed"
  | "no_content";

export class ConvertError extends Error {
  constructor(
    public code: ConvertErrorCode,
    message: string,
  ) {
    super(message);
  }
}

export const FETCH_TIMEOUT_MS = 10_000;
export const MAX_RESPONSE_BYTES = 5 * 1024 * 1024;
const MAX_REDIRECTS = 5;

export function parseHttpUrl(input: string): URL | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (!url.hostname) return null;
  return url;
}

function isBlockedIPv4(ip: string): boolean {
  const [a, b, c] = ip.split(".").map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0 && c === 0) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

function isBlockedIPv6(ip: string): boolean {
  const lower = ip.toLowerCase();
  const mapped = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return isBlockedIPv4(mapped[1]);
  const mappedHex = lower.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (mappedHex) {
    const hi = parseInt(mappedHex[1], 16);
    const lo = parseInt(mappedHex[2], 16);
    return isBlockedIPv4(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`);
  }
  return (
    lower === "::" ||
    lower === "::1" ||
    /^f[cd]/.test(lower) ||
    /^fe[89ab]/.test(lower) ||
    lower.startsWith("ff")
  );
}

export function isBlockedIp(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) return isBlockedIPv4(ip);
  if (version === 6) return isBlockedIPv6(ip);
  return true;
}

export async function assertPublicHost(hostname: string): Promise<void> {
  const host = hostname.replace(/^\[|\]$/g, "");
  const blocked = new ConvertError(
    "fetch_failed",
    "내부 주소로는 접속할 수 없습니다.",
  );
  if (isIP(host)) {
    if (isBlockedIp(host)) throw blocked;
    return;
  }
  let addresses: { address: string }[];
  try {
    addresses = await lookup(host, { all: true });
  } catch {
    throw new ConvertError("fetch_failed", "주소를 찾을 수 없습니다.");
  }
  if (addresses.length === 0 || addresses.some((a) => isBlockedIp(a.address))) {
    throw blocked;
  }
}

function decoderFor(res: Response): TextDecoder {
  const charset = res.headers
    .get("content-type")
    ?.match(/charset=["']?([^;"'\s]+)/i)?.[1];
  try {
    return new TextDecoder(charset ?? "utf-8");
  } catch {
    return new TextDecoder();
  }
}

async function readLimited(res: Response): Promise<string> {
  const declared = Number(res.headers.get("content-length"));
  if (declared > MAX_RESPONSE_BYTES) {
    throw new ConvertError("fetch_failed", "페이지가 너무 큽니다.");
  }
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_RESPONSE_BYTES) {
      await reader.cancel();
      throw new ConvertError("fetch_failed", "페이지가 너무 큽니다.");
    }
    chunks.push(value);
  }
  return decoderFor(res).decode(Buffer.concat(chunks));
}

/** 리다이렉트를 직접 따라가며 매 단계의 호스트를 검사한다. */
export async function safeFetchHtml(
  start: URL,
  fetchImpl: typeof fetch = fetch,
): Promise<{ html: string; finalUrl: URL }> {
  const signal = AbortSignal.timeout(FETCH_TIMEOUT_MS);
  let url = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublicHost(url.hostname);
    let res: Response;
    try {
      res = await fetchImpl(url, {
        redirect: "manual",
        signal,
        headers: {
          accept: "text/html,application/xhtml+xml",
          "user-agent": "Mozilla/5.0 (compatible; url-to-markdown/0.1)",
        },
      });
    } catch {
      throw new ConvertError("fetch_failed", "페이지에 접속하지 못했습니다.");
    }
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      await res.body?.cancel();
      let next: URL | null = null;
      try {
        next = location ? parseHttpUrl(new URL(location, url).href) : null;
      } catch {
        next = null;
      }
      if (!next) {
        throw new ConvertError("fetch_failed", "잘못된 리다이렉트입니다.");
      }
      url = next;
      continue;
    }
    if (!res.ok) {
      await res.body?.cancel();
      throw new ConvertError(
        "fetch_failed",
        `페이지가 오류(${res.status})로 응답했습니다.`,
      );
    }
    try {
      return { html: await readLimited(res), finalUrl: url };
    } catch (e) {
      if (e instanceof ConvertError) throw e;
      throw new ConvertError("fetch_failed", "페이지를 읽지 못했습니다.");
    }
  }
  throw new ConvertError("fetch_failed", "리다이렉트가 너무 많습니다.");
}
