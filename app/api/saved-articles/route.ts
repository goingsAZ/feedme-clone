import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function text(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v : null;
}

function optionalText(v: unknown): string | null | undefined {
  if (v === null || v === undefined) return null;
  return typeof v === "string" ? v : undefined;
}

function isHttpUrl(value: string) {
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  const supabase = await createClient();
  // 권한은 서버가 확인한 사용자로만 판단한다.
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) {
    return Response.json({ error: { code: "unauthorized" } }, { status: 401 });
  }

  let body: Record<string, unknown> = {};
  try {
    const parsed = await request.json();
    if (parsed && typeof parsed === "object") body = parsed;
  } catch {
    // 아래 검증에서 400으로 처리한다.
  }
  const url = text(body.url);
  const host = text(body.host);
  const title = text(body.title);
  const markdown = text(body.markdown);
  const author = optionalText(body.author);
  const published = optionalText(body.published);
  if (
    !url ||
    !isHttpUrl(url) ||
    !host ||
    !title ||
    !markdown ||
    author === undefined ||
    published === undefined
  ) {
    return Response.json({ error: { code: "invalid_input" } }, { status: 400 });
  }

  // 열을 하나씩 지정해 프롬프트 같은 다른 값이 저장되지 않게 한다.
  const { data: row, error } = await supabase
    .from("saved_articles")
    .upsert(
      {
        user_id: user.id,
        url,
        host,
        title,
        author,
        published,
        markdown,
        saved_at: new Date().toISOString(),
      },
      { onConflict: "user_id,url" },
    )
    .select("id")
    .single();
  if (error || !row) {
    console.error("saved_articles upsert failed", error);
    return Response.json({ error: { code: "save_failed" } }, { status: 500 });
  }
  return Response.json({ id: row.id });
}
