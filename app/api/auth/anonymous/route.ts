import { NextRequest, NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";

function toSafeRedirectPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/")) return "/fitting";
  return raw;
}

function htmlNavigate(path: string) {
  const escapedPath = JSON.stringify(path);
  const body = `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta http-equiv="Cache-Control" content="no-store" />
    <title>正在进入 Clozy…</title>
  </head>
  <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; padding: 20px;">
    <p>正在跳转，请稍候…</p>
    <p><a id="fallback-link" href=${escapedPath}>若未自动跳转，请点击这里</a></p>
    <script>
      window.location.replace(${escapedPath});
    </script>
  </body>
</html>`;

  return new NextResponse(body, {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const safeRedirect = toSafeRedirectPath(req.nextUrl.searchParams.get("redirect"));

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    const { error } = await supabase.auth.signInAnonymously();
    if (error) {
      return htmlNavigate("/onboarding?error=anonymous_signin_failed");
    }
  }

  return htmlNavigate(safeRedirect);
}

export async function POST() {
  const supabase = await createClient();

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (session) {
    return NextResponse.json({ ok: true, alreadySignedIn: true });
  }

  const { error } = await supabase.auth.signInAnonymously();

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, alreadySignedIn: false });
}
