import { convertUrl } from "@/lib/convert";
import { ConvertError } from "@/lib/url-guard";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let url: unknown;
  try {
    ({ url } = await request.json());
  } catch {
    url = undefined;
  }
  if (typeof url !== "string") {
    return Response.json(
      { error: { code: "invalid_url", message: "올바른 URL이 아닙니다." } },
      { status: 400 },
    );
  }
  try {
    return Response.json(await convertUrl(url));
  } catch (e) {
    if (e instanceof ConvertError) {
      const status = e.code === "invalid_url" ? 400 : e.code === "no_content" ? 422 : 502;
      return Response.json(
        { error: { code: e.code, message: e.message } },
        { status },
      );
    }
    return Response.json(
      { error: { code: "fetch_failed", message: "변환 중 오류가 발생했습니다." } },
      { status: 500 },
    );
  }
}
