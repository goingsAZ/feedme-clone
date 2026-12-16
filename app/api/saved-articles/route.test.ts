// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  user: null as { id: string } | null,
  upsert: vi.fn(),
  result: { data: { id: "row-1" }, error: null } as {
    data: { id: string } | null;
    error: { message: string } | null;
  },
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: state.user } }) },
    from: (table: string) => ({
      upsert: (row: unknown, opts: unknown) => {
        state.upsert(table, row, opts);
        return { select: () => ({ single: async () => state.result }) };
      },
    }),
  }),
}));

import { POST } from "./route";

const valid = {
  url: "https://example.com/a",
  host: "example.com",
  title: "제목",
  author: "저자",
  published: "2026-01-02",
  markdown: "# 본문",
};

function post(body: unknown) {
  return POST(
    new Request("http://localhost/api/saved-articles", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  state.user = { id: "user-1" };
  state.upsert.mockReset();
  state.result = { data: { id: "row-1" }, error: null };
});

describe("POST /api/saved-articles", () => {
  it("로그인하지 않으면 401이고 아무것도 저장하지 않는다", async () => {
    state.user = null;
    const res = await post(valid);
    expect(res.status).toBe(401);
    expect(state.upsert).not.toHaveBeenCalled();
  });

  it("서버가 확인한 사용자 id로 저장하고, 본문의 user_id는 무시한다", async () => {
    const res = await post({ ...valid, user_id: "someone-else" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: "row-1" });
    const [table, row] = state.upsert.mock.calls[0];
    expect(table).toBe("saved_articles");
    expect(row.user_id).toBe("user-1");
  });

  it("같은 URL은 (user_id, url) 충돌 시 갱신하도록 upsert한다", async () => {
    await post(valid);
    const [, , opts] = state.upsert.mock.calls[0];
    expect(opts).toEqual({ onConflict: "user_id,url" });
  });

  it("저장하는 열은 제목, URL, 저자, 발행일, 본문뿐이며 프롬프트는 저장하지 않는다", async () => {
    await post({ ...valid, prompt: "요약해줘", custom: "직접 입력" });
    const [, row] = state.upsert.mock.calls[0];
    expect(Object.keys(row).sort()).toEqual(
      [
        "author",
        "host",
        "markdown",
        "published",
        "saved_at",
        "title",
        "url",
        "user_id",
      ].sort(),
    );
  });

  it("저자와 발행일이 없어도 저장된다", async () => {
    const res = await post({ ...valid, author: null, published: null });
    expect(res.status).toBe(200);
    const [, row] = state.upsert.mock.calls[0];
    expect(row.author).toBeNull();
    expect(row.published).toBeNull();
  });

  it.each([
    ["JSON이 아님", "not json"],
    ["본문 없음", { ...valid, markdown: "  " }],
    ["제목 없음", { ...valid, title: "" }],
    ["http(s)가 아닌 URL", { ...valid, url: "javascript:alert(1)" }],
    ["문자열이 아닌 본문", { ...valid, markdown: 1 }],
  ])("잘못된 입력(%s)은 400이고 저장하지 않는다", async (_name, body) => {
    const res = await post(body);
    expect(res.status).toBe(400);
    expect(state.upsert).not.toHaveBeenCalled();
  });

  it("DB 오류는 500으로 알린다", async () => {
    state.result = { data: null, error: { message: "boom" } };
    const res = await post(valid);
    expect(res.status).toBe(500);
  });
});
