import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function DELETE(
  _request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    return Response.json({ error: { code: "unauthorized" } }, { status: 401 });
  }

  const { id } = await ctx.params;
  if (!UUID.test(id)) {
    return Response.json({ error: { code: "not_found" } }, { status: 404 });
  }

  // RLS가 본인 행만 남기므로, 남의 글과 없는 글은 둘 다 삭제된 행이 없다.
  const { data: deleted, error } = await supabase
    .from("saved_articles")
    .delete()
    .eq("id", id)
    .select("id");
  if (error) {
    return Response.json({ error: { code: "delete_failed" } }, { status: 500 });
  }
  if (!deleted || deleted.length === 0) {
    return Response.json({ error: { code: "not_found" } }, { status: 404 });
  }
  return new Response(null, { status: 204 });
}
