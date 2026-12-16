import { FileTextIcon } from "lucide-react";

import { Converter } from "@/components/converter";
import { ThemeToggle } from "@/components/theme-toggle";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-180 flex-1 flex-col gap-6 px-4 py-4 text-sm break-keep">
      <header className="flex items-center justify-between py-1">
        <div className="flex items-center gap-2 text-base font-semibold tracking-tight">
          <span className="grid size-7 place-items-center rounded-md bg-primary text-primary-foreground">
            <FileTextIcon className="size-4" />
          </span>
          URL → Markdown
        </div>
        <ThemeToggle />
      </header>
      <Converter />
    </main>
  );
}
