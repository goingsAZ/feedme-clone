"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ProfileForm({
  email,
  displayName,
  userId,
}: {
  email: string;
  displayName: string;
  userId: string;
}) {
  const [name, setName] = useState(displayName);
  const [isSaving, setIsSaving] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    const supabase = createClient();
    const { error } = await supabase
      .from("profiles")
      .update({ display_name: name.trim() || null })
      .eq("id", userId);
    setIsSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("저장했습니다.");
    router.refresh();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-medium text-lg tracking-normal">설정</CardTitle>
        <CardDescription>내 프로필 정보를 확인하고 표시 이름을 바꿉니다.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          <div className="grid gap-2">
            <Label htmlFor="email">이메일</Label>
            <Input id="email" type="email" value={email} readOnly />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="display-name">표시 이름</Label>
            <Input
              id="display-name"
              value={name}
              maxLength={50}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <Button type="submit" disabled={isSaving}>
            {isSaving ? "저장 중..." : "저장"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
