"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircleIcon,
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  ExternalLinkIcon,
  FileTextIcon,
  InfoIcon,
  LinkIcon,
  Loader2Icon,
  BookmarkIcon,
  BookmarkCheckIcon,
  XIcon,
} from "lucide-react";
import { toast } from "sonner";

import { MarkdownView } from "@/components/markdown-view";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { ConvertResult } from "@/lib/convert";
import { formatDate } from "@/lib/format-date";
import {
  composeText,
  fitsInUrl,
  openUrl,
  toFilename,
  type Target,
} from "@/lib/send";

const PRESETS = ["요약해줘", "한국어로 번역해줘", "쉽게 설명해줘"] as const;
const CUSTOM = "custom";
const TARGET_LABEL: Record<Target, string> = {
  chatgpt: "ChatGPT",
  claude: "Claude",
};

type Failure = { kind: "field" | "alert"; title: string; message: string };

function isHttpUrl(value: string) {
  try {
    const u = new URL(value.trim());
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

type SaveState = "idle" | "saving" | "saved";

export function Converter({ signedIn }: { signedIn: boolean }) {
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ConvertResult | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [preset, setPreset] = useState<string | null>(null);
  const [custom, setCustom] = useState("");
  const [copied, setCopied] = useState(false);
  const requestId = useRef(0);
  const saveToken = useRef(0);
  const router = useRouter();

  const promptText = preset === CUSTOM ? custom : (preset ?? "");

  function reset() {
    requestId.current++;
    setBusy(false);
    setUrl("");
    setResult(null);
    setFailure(null);
    setPreset(null);
    setCustom("");
    setCopied(false);
    setSaveState("idle");
    saveToken.current++;
    toast.dismiss();
  }

  async function convert(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    toast.dismiss();
    setResult(null);
    setSaveState("idle");
    saveToken.current++;
    setPreset(null);
    setCustom("");
    if (!isHttpUrl(url)) {
      setFailure({
        kind: "field",
        title: "",
        message:
          "올바른 URL이 아닙니다. http:// 또는 https://로 시작하는 주소를 입력하세요.",
      });
      return;
    }
    setFailure(null);
    setBusy(true);
    const id = ++requestId.current;
    try {
      const res = await fetch("/api/convert", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: url.trim() }),
      });
      const data = await res.json();
      if (id !== requestId.current) return;
      if (res.ok) {
        setResult(data);
      } else if (data.error?.code === "invalid_url") {
        setFailure({
          kind: "field",
          title: "",
          message:
            "올바른 URL이 아닙니다. http:// 또는 https://로 시작하는 주소를 입력하세요.",
        });
      } else if (data.error?.code === "no_content") {
        setFailure({
          kind: "alert",
          title: "이 페이지에서 본문을 찾지 못했습니다",
          message:
            "로그인이 필요하거나 JavaScript로 내용을 그리는 페이지는 변환할 수 없습니다.",
        });
      } else {
        setFailure({
          kind: "alert",
          title: "페이지에 접속하지 못했습니다",
          message:
            "주소가 맞는지 확인하고 다시 시도해 주세요. 사이트가 응답하지 않거나, 변환할 수 없는 내부 주소일 수 있습니다.",
        });
      }
    } catch {
      if (id !== requestId.current) return;
      setFailure({
        kind: "alert",
        title: "페이지에 접속하지 못했습니다",
        message: "네트워크 상태를 확인하고 다시 시도해 주세요.",
      });
    } finally {
      if (id === requestId.current) setBusy(false);
    }
  }

  async function save() {
    if (!result || saveState !== "idle") return;
    setSaveState("saving");
    const token = saveToken.current;
    try {
      const res = await fetch("/api/saved-articles", {
        method: "POST",
        headers: { "content-type": "application/json" },
        // 프롬프트는 보내지 않는다. 저장하는 것은 변환 결과뿐이다.
        body: JSON.stringify({
          url: result.url,
          host: result.host,
          title: result.title,
          author: result.author,
          published: result.published,
          markdown: result.markdown,
        }),
      });
      if (res.status === 401) {
        toast.error("로그인이 필요합니다", {
          description: "로그인한 뒤 다시 저장해 주세요.",
        });
        if (token === saveToken.current) setSaveState("idle");
        return;
      }
      if (!res.ok) throw new Error("save failed");
      // 저장하는 사이 다른 URL을 변환했다면 지금 결과의 상태를 건드리지 않는다.
      if (token === saveToken.current) setSaveState("saved");
      toast.success("저장했습니다", {
        description: "저장한 글 목록에서 다시 볼 수 있습니다.",
        action: { label: "목록 보기", onClick: () => router.push("/saved") },
      });
    } catch {
      if (token === saveToken.current) setSaveState("idle");
      toast.error("저장하지 못했습니다", {
        description: "잠시 후 저장 버튼을 다시 눌러 주세요.",
      });
    }
  }

  async function copy() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.markdown);
    } catch {
      toast.error("클립보드에 복사하지 못했습니다", {
        description: "브라우저의 클립보드 권한을 확인해 주세요.",
      });
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
    toast.success("Markdown을 복사했습니다", {
      description: `${result.markdown.length.toLocaleString("ko-KR")}자`,
    });
  }

  function download() {
    if (!result) return;
    const name = toFilename(result.title);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([result.markdown], { type: "text/markdown;charset=utf-8" }),
    );
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
    toast.success("다운로드를 시작했습니다", { description: name });
  }

  function openIn(target: Target) {
    if (!result) return;
    const text = composeText(promptText, result.markdown);
    const label = TARGET_LABEL[target];
    if (fitsInUrl(text)) {
      window.open(openUrl(target, text), "_blank", "noopener,noreferrer");
      toast.success(`${label}를 새 탭에서 열었습니다`, {
        description: promptText.trim()
          ? `"${promptText.trim()}" + 본문이 입력창에 채워져 있습니다.`
          : "본문이 입력창에 채워져 있습니다.",
      });
      return;
    }
    // 클릭 직후 동기적으로 쓰기를 시작해야 사용자 활성화가 유지된다.
    const written = navigator.clipboard.writeText(text);
    window.open(openUrl(target, text), "_blank", "noopener,noreferrer");
    written.then(
      () =>
        toast.success("클립보드에 복사했습니다", {
          description: `새 탭에서 ${label} 빈 채팅을 열었습니다. 입력창에 붙여넣으세요.`,
        }),
      () =>
        toast.error("클립보드에 복사하지 못했습니다", {
          description: "복사하기 버튼으로 본문을 직접 복사해 붙여넣으세요.",
        }),
    );
  }

  const longText = result
    ? !fitsInUrl(composeText(promptText, result.markdown))
    : false;
  const published = result ? formatDate(result.published) : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-[22px] font-semibold tracking-tight">
          웹 페이지를 Markdown으로
        </h1>
        <p className="text-muted-foreground">
          URL을 붙여넣으면 본문만 뽑아 Markdown으로 바꿔 드립니다. 그대로
          ChatGPT나 Claude에 넘길 수 있습니다.
        </p>
      </div>

      <form onSubmit={convert} noValidate className="flex flex-col gap-1.5">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative min-w-0 flex-1">
            <LinkIcon className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input
              type="url"
              inputMode="url"
              autoComplete="off"
              placeholder="https://example.com/article"
              aria-label="웹 페이지 URL"
              aria-invalid={failure?.kind === "field"}
              readOnly={busy}
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                if (failure?.kind === "field") setFailure(null);
              }}
              className="px-8.5"
            />
            {url && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="지우기"
                onClick={reset}
                className="absolute right-0.5 top-0.5 size-8 text-muted-foreground"
              >
                <XIcon />
              </Button>
            )}
          </div>
          <Button type="submit" disabled={busy}>
            {busy && <Loader2Icon className="animate-spin" />}
            {busy ? "변환 중…" : "변환"}
          </Button>
        </div>
        {failure?.kind === "field" && (
          <FieldError role="alert">{failure.message}</FieldError>
        )}
      </form>

      {failure?.kind === "alert" && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>{failure.title}</AlertTitle>
          <AlertDescription>{failure.message}</AlertDescription>
        </Alert>
      )}

      {!busy && !result && !failure && (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FileTextIcon />
            </EmptyMedia>
            <EmptyTitle>아직 변환한 페이지가 없습니다</EmptyTitle>
            <EmptyDescription>
              기사, 블로그 글, 문서 페이지의 주소를 붙여넣고 변환을 눌러
              보세요.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}

      {busy && (
        <Card aria-busy="true">
          <CardHeader className="gap-2.5 border-b">
            <Skeleton className="h-3.5 w-36" />
            <Skeleton className="h-6 w-4/5" />
            <Skeleton className="h-3.5 w-52" />
          </CardHeader>
          <CardContent className="flex flex-col gap-2.5 pt-2">
            <Skeleton className="h-3.5" />
            <Skeleton className="h-3.5 w-[94%]" />
            <Skeleton className="h-3.5 w-[88%]" />
            <Skeleton className="h-3.5 w-3/5" />
          </CardContent>
        </Card>
      )}

      {result && !busy && (
        <Card className="gap-0 py-0">
          <CardHeader className="gap-1.5 border-b py-5">
            <div className="truncate text-[13px] text-muted-foreground">
              {result.host} · {result.url.replace(/^https?:\/\//, "")}
            </div>
            <CardTitle className="text-xl leading-snug text-balance">
              {result.title}
            </CardTitle>
            <div className="text-[13px] text-muted-foreground">
              {[
                result.author,
                published,
                `${result.markdown.length.toLocaleString("ko-KR")}자`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </div>
          </CardHeader>

          <div className="flex flex-col gap-3.5 border-b bg-muted/50 px-5 py-4">
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <Button variant="outline" onClick={copy}>
                {copied ? <CheckIcon /> : <CopyIcon />}
                {copied ? "복사됨" : "복사하기"}
              </Button>
              <Button variant="outline" onClick={download}>
                <DownloadIcon />
                .md 다운로드
              </Button>
              {signedIn ? (
                <Button
                  variant={saveState === "saved" ? "secondary" : "default"}
                  onClick={save}
                  disabled={saveState !== "idle"}
                >
                  {saveState === "saving" ? (
                    <Loader2Icon className="animate-spin" />
                  ) : saveState === "saved" ? (
                    <BookmarkCheckIcon />
                  ) : (
                    <BookmarkIcon />
                  )}
                  {saveState === "saving"
                    ? "저장 중…"
                    : saveState === "saved"
                      ? "저장됨"
                      : "저장"}
                </Button>
              ) : (
                <Link
                  href="/auth/login?next=/"
                  className={buttonVariants({ variant: "default" })}
                >
                  <BookmarkIcon />
                  로그인하고 저장
                </Link>
              )}
            </div>

            <Field>
              <FieldLabel id="prompt-label">
                LLM에 보낼 프롬프트
                <span className="font-normal text-muted-foreground">
                  (선택)
                </span>
              </FieldLabel>
              <ToggleGroup
                aria-labelledby="prompt-label"
                variant="outline"
                spacing={1.5}
                className="flex-wrap"
                value={preset ? [preset] : []}
                onValueChange={(v) => setPreset(v[0] ?? null)}
              >
                {PRESETS.map((p) => (
                  <ToggleGroupItem key={p} value={p} className="rounded-full">
                    {p}
                  </ToggleGroupItem>
                ))}
                <ToggleGroupItem value={CUSTOM} className="rounded-full">
                  직접 입력
                </ToggleGroupItem>
              </ToggleGroup>
              {preset === CUSTOM && (
                <Input
                  autoFocus
                  placeholder="예: 핵심 주장 3가지와 반론을 정리해줘"
                  aria-label="직접 입력한 프롬프트"
                  value={custom}
                  onChange={(e) => setCustom(e.target.value)}
                />
              )}
            </Field>

            <div className="flex flex-col gap-2 sm:flex-row">
              <Button onClick={() => openIn("chatgpt")}>
                ChatGPT로 열기
                <ExternalLinkIcon data-icon="inline-end" />
              </Button>
              <Button onClick={() => openIn("claude")}>
                Claude로 열기
                <ExternalLinkIcon data-icon="inline-end" />
              </Button>
            </div>
            <p className="flex items-start gap-1.5 text-[13px] text-muted-foreground">
              <InfoIcon className="mt-0.5 size-3.5 shrink-0" />
              {longText
                ? `본문이 길어(${result.markdown.length.toLocaleString("ko-KR")}자) 새 채팅에 바로 채울 수 없습니다. 열기를 누르면 프롬프트와 본문을 클립보드에 복사한 뒤 빈 채팅을 엽니다.`
                : "선택한 프롬프트가 본문 앞에 붙어 새 탭의 입력창에 채워집니다."}
            </p>
          </div>

          <MarkdownView>{result.markdown}</MarkdownView>
        </Card>
      )}
    </div>
  );
}
