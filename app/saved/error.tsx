"use client";

import { AlertCircleIcon } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export default function SavedError({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-180 flex-1 flex-col gap-4 px-4 py-4 text-sm break-keep">
      <Alert variant="destructive">
        <AlertCircleIcon />
        <AlertTitle>저장한 글을 불러오지 못했습니다</AlertTitle>
        <AlertDescription>
          잠시 후 다시 시도해 주세요. 계속되면 새로고침해 보세요.
        </AlertDescription>
      </Alert>
      <div>
        <Button variant="outline" onClick={reset}>
          다시 시도
        </Button>
      </div>
    </main>
  );
}
