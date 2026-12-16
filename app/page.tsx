import { Converter } from "@/components/converter";
import { createClient } from "@/lib/supabase/server";

export default async function Home() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  // 버튼 표시용일 뿐이다. 저장 권한은 API가 서버에서 다시 확인한다.
  const signedIn = Boolean(data?.claims);

  return (
    <main className="mx-auto flex w-full max-w-180 flex-1 flex-col gap-6 px-4 py-4 text-sm break-keep">
      <Converter signedIn={signedIn} />
    </main>
  );
}
