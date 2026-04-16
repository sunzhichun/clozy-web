"use client";

import { Inter } from "next/font/google";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { createClient } from "@/lib/supabase/client";

const interBold = Inter({
  subsets: ["latin"],
  weight: "700",
  display: "swap",
});

export default function OnboardingPage() {
  const router = useRouter();
  const [error] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    const params = new URLSearchParams(window.location.search);
    return params.get("error") === "anonymous_signin_failed"
      ? "匿名登录失败，请检查网络后重试。"
      : null;
  });

  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();

    void (async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user || cancelled) return;
        router.replace("/fitting");
      } catch {
        // 已登录检测失败时忽略，由用户手动点击入口
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <main className="relative mx-auto min-h-[var(--app-viewport-height,100dvh)] w-full max-w-[393px] px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <header className="absolute left-6 right-6 top-[min(16vh,6.5rem)] text-center">
          <div className="mb-8 flex justify-center">
            <div className="relative h-40 w-40">
              <span className="absolute right-1 top-8 h-5 w-5 rounded-full bg-[#DCD0FF]" />
              <span className="absolute left-4 top-[8rem] h-6 w-6 rounded-full bg-[#A8E6CF]" />
              <div className="absolute left-1/2 top-1/2 flex h-25 w-25 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[1.75rem] bg-white shadow-[0_0_45px_-18px_#A8E6CF]">
                <svg
                  viewBox="0 0 120 120"
                  className="h-20 w-20"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M43 36h34l16 5-3 22H77v25H43V63H30l-3-22 16-5z"
                    stroke="#A8E6CF"
                    strokeWidth="6"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M45 36c0 8 7 14 15 14s15-6 15-14"
                    stroke="#A8E6CF"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </div>
          </div>
          <h1
            className={`${interBold.className} -mt-6 text-3xl font-bold tracking-tight text-[var(--foreground)]`}
          >
            CLOZY
          </h1>
        </header>

        <div className="absolute left-1/2 top-[75%] flex w-[calc(100%-3rem)] max-w-[320px] -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-3">
          {error ? (
            <p className="text-center text-xs text-red-600" role="alert">
              {error}
            </p>
          ) : null}
          <a
            href="/api/auth/anonymous?redirect=/fitting"
            className="block w-[min(220px,72vw)] rounded-full bg-[var(--accent-mint)] py-3.5 text-center text-base font-semibold text-[var(--foreground)] shadow-sm"
          >
            直接使用
          </a>
          <ul className="mt-2 w-[min(220px,72vw)] pl-2 space-y-2 text-left text-xs font-medium leading-5 text-[#747783]">
            <li className="flex items-center gap-2">
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#DCD0FF]" />
              <span>上传衣物</span>
            </li>
            <li className="flex items-center gap-2">
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#A8E6CF]" />
              <span>试穿与搭配</span>
            </li>
            <li className="flex items-center gap-2">
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#DCD0FF]" />
              <span>保存穿搭与OOTD</span>
            </li>
          </ul>
        </div>
      </main>
    </div>
  );
}
