import Link from "next/link";
import { FileTextIcon } from "lucide-react";

import { createClient } from "@/lib/supabase/server";
import { LogoutButton } from "@/components/logout-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonVariants } from "@/components/ui/button";

export async function SiteHeader() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);

  return (
    <header className="mx-auto flex w-full max-w-180 items-center justify-between px-4 pt-4 pb-1 text-sm">
      <Link href="/" className="flex items-center gap-2 text-base font-semibold tracking-tight">
        <span className="grid size-7 place-items-center rounded-md bg-primary text-primary-foreground">
          <FileTextIcon className="size-4" />
        </span>
        URL → Markdown
      </Link>
      <nav className="flex items-center gap-1">
        {signedIn ? (
          <>
            <Link href="/saved" className={buttonVariants({ variant: "ghost", size: "sm" })}>
              저장한 글
            </Link>
            <Link href="/settings" className={buttonVariants({ variant: "ghost", size: "sm" })}>
              설정
            </Link>
            <LogoutButton />
          </>
        ) : (
          <Link href="/auth/login" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            로그인
          </Link>
        )}
        <ThemeToggle />
      </nav>
    </header>
  );
}
