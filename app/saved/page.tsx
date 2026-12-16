import Link from "next/link";
import { BookmarkIcon } from "lucide-react";
import { redirect } from "next/navigation";

import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { formatDate } from "@/lib/format-date";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "저장한 글 · URL → Markdown" };

export default async function SavedPage() {
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) redirect("/auth/login?next=/saved");

  const { data: articles, error } = await supabase
    .from("saved_articles")
    .select("id, title, host, saved_at")
    .eq("user_id", userData.user.id)
    .order("saved_at", { ascending: false });
  if (error) throw new Error("저장한 글을 불러오지 못했습니다.");

  return (
    <main className="mx-auto flex w-full max-w-180 flex-1 flex-col gap-6 px-4 py-4 text-sm break-keep">
      <h1 className="text-[22px] font-semibold tracking-tight">저장한 글</h1>

      {articles.length === 0 ? (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <BookmarkIcon />
            </EmptyMedia>
            <EmptyTitle>아직 저장한 글이 없습니다</EmptyTitle>
            <EmptyDescription>
              URL을 변환한 뒤 저장을 누르면 여기에 모입니다.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Link href="/" className={buttonVariants()}>
              변환하러 가기
            </Link>
          </EmptyContent>
        </Empty>
      ) : (
        <ul className="flex flex-col gap-3">
          {articles.map((a) => (
            <li key={a.id}>
              <Link href={`/saved/${a.id}`} className="block">
                <Card className="gap-1 px-5 py-4 transition-colors hover:bg-muted/50">
                  <div className="text-base font-medium leading-snug text-balance">
                    {a.title}
                  </div>
                  <div className="text-[13px] text-muted-foreground">
                    {[a.host, formatDate(a.saved_at)]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
