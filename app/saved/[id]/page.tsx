import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";

import { MarkdownView } from "@/components/markdown-view";
import { SavedArticleActions } from "@/components/saved-article-actions";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/format-date";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function SavedArticlePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) redirect(`/auth/login?next=/saved/${encodeURIComponent(id)}`);
  if (!UUID.test(id)) notFound();

  // RLS도 본인 행만 돌려주지만, 조건에도 명시한다. 남의 글은 없는 글과 같은 404다.
  const { data: article, error } = await supabase
    .from("saved_articles")
    .select("id, title, url, host, author, published, markdown, saved_at")
    .eq("id", id)
    .eq("user_id", userData.user.id)
    .maybeSingle();
  if (error) throw new Error("저장한 글을 불러오지 못했습니다.");
  if (!article) notFound();

  const meta = [
    article.author,
    formatDate(article.published),
    `${formatDate(article.saved_at)} 저장`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <main className="mx-auto flex w-full max-w-180 flex-1 flex-col gap-4 px-4 py-4 text-sm break-keep">
      <div>
        <Link
          href="/saved"
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          <ArrowLeftIcon />
          저장한 글
        </Link>
      </div>
      <Card className="gap-0 py-0">
        <CardHeader className="gap-1.5 border-b py-5">
          <div className="truncate text-[13px] text-muted-foreground">
            {article.host} · {article.url.replace(/^https?:\/\//, "")}
          </div>
          <CardTitle className="text-xl leading-snug text-balance">
            {article.title}
          </CardTitle>
          <div className="text-[13px] text-muted-foreground">{meta}</div>
        </CardHeader>
        <div className="border-b bg-muted/50 px-5 py-4">
          <SavedArticleActions
            id={article.id}
            title={article.title}
            url={article.url}
            markdown={article.markdown}
          />
        </div>
        <MarkdownView>{article.markdown}</MarkdownView>
      </Card>
    </main>
  );
}
