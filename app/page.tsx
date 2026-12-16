import { Converter } from "@/components/converter";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-180 flex-1 flex-col gap-6 px-4 py-4 text-sm break-keep">
      <Converter />
    </main>
  );
}
