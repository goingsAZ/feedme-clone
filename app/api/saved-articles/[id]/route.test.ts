// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  user: null as { id: string } | null,
  deleted: [] as string[],
  eq: vi.fn(),
  result: { data: [{ id: "x" }], error: null } as {
    data: { id: string }[] | null;
    error: { message: string } | null;
  },
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: state.user } }) },
    from: () => ({
      delete: () => ({
        eq: (col: string, val: string) => {
          state.eq(col, val);
          return { select: async () => state.result };
        },
      }),
    }),
  }),
}));

import { DELETE } from "./route";

const ID = "3f2b8c1e-9d4a-4b7e-8a1c-0d5e6f7a8b9c";

function del(id: string) {
  return DELETE(new Request(`http://localhost/api/saved-articles/${id}`), {
    params: Promise.resolve({ id }),
  });
}

beforeEach(() => {
  state.user = { id: "user-1" };
  state.eq.mockReset();
  state.result = { data: [{ id: ID }], error: null };
});

describe("DELETE /api/saved-articles/[id]", () => {
  it("로그인하지 않으면 401이고 삭제를 시도하지 않는다", async () => {
    state.user = null;
    const res = await del(ID);
    expect(res.status).toBe(401);
    expect(state.eq).not.toHaveBeenCalled();
  });

  it("본인의 글을 삭제하면 204", async () => {
    const res = await del(ID);
    expect(res.status).toBe(204);
    expect(state.eq).toHaveBeenCalledWith("id", ID);
  });

  it("남의 글이거나 없는 글(삭제된 행이 없음)은 404로 같은 응답이다", async () => {
    state.result = { data: [], error: null };
    const res = await del(ID);
    expect(res.status).toBe(404);
  });

  it("uuid 형식이 아닌 id는 DB를 거치지 않고 404", async () => {
    const res = await del("abc");
    expect(res.status).toBe(404);
    expect(state.eq).not.toHaveBeenCalled();
  });

  it("DB 오류는 500", async () => {
    state.result = { data: null, error: { message: "boom" } };
    const res = await del(ID);
    expect(res.status).toBe(500);
  });
});
