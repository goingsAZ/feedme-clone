"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  ExternalLinkIcon,
  Loader2Icon,
  Trash2Icon,
} from "lucide-react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { toFilename } from "@/lib/send";

export function SavedArticleActions({
  id,
  title,
  url,
  markdown,
}: {
  id: string;
  title: string;
  url: string;
  markdown: string;
}) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(markdown);
    } catch {
      toast.error("클립보드에 복사하지 못했습니다", {
        description: "브라우저의 클립보드 권한을 확인해 주세요.",
      });
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
    toast.success("Markdown을 복사했습니다", {
      description: `${markdown.length.toLocaleString("ko-KR")}자`,
    });
  }

  function download() {
    const name = toFilename(title);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([markdown], { type: "text/markdown;charset=utf-8" }),
    );
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
    toast.success("다운로드를 시작했습니다", { description: name });
  }

  async function remove() {
    if (deleting) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/saved-articles/${id}`, { method: "DELETE" });
      // 이미 지워진 글(404)도 목록에서 사라진 상태이므로 같은 결과로 본다.
      if (!res.ok && res.status !== 404) throw new Error("delete failed");
    } catch {
      setDeleting(false);
      toast.error("삭제하지 못했습니다", {
        description: "잠시 후 다시 시도해 주세요.",
      });
      return;
    }
    toast.success("삭제했습니다");
    router.push("/saved");
    router.refresh();
  }

  return (
    <div className="grid grid-cols-2 gap-2 sm:flex">
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonVariants({ variant: "outline" })}
      >
        <ExternalLinkIcon />
        원문 보기
      </a>
      <Button variant="outline" onClick={copy}>
        {copied ? <CheckIcon /> : <CopyIcon />}
        {copied ? "복사됨" : "복사하기"}
      </Button>
      <Button variant="outline" onClick={download}>
        <DownloadIcon />
        .md 다운로드
      </Button>
      <AlertDialog open={open} onOpenChange={(o) => !deleting && setOpen(o)}>
        <AlertDialogTrigger
          render={<Button variant="outline" className="text-destructive" />}
        >
          <Trash2Icon />
          삭제
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>이 글을 삭제할까요?</AlertDialogTitle>
            <AlertDialogDescription>
              저장한 글이 목록에서 사라지고 다시 볼 수 없습니다. 원문 페이지에는
              영향이 없습니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>취소</AlertDialogCancel>
            <Button variant="destructive" onClick={remove} disabled={deleting}>
              {deleting && <Loader2Icon className="animate-spin" />}
              삭제
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
