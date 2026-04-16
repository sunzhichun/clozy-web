"use client";

import { useEffect, useRef } from "react";

const SESSION_OK_KEY = "clozy_anonymous_session_ok";

/**
 * 首次访问时建立匿名会话（cookie）。成功后 refresh 一次，让 RSC 读到新 cookie。
 */
export function EnsureAnonymousSession() {
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    if (typeof window === "undefined") return;
    if (sessionStorage.getItem(SESSION_OK_KEY)) return;

    void (async () => {
      try {
        const res = await fetch("/api/auth/anonymous", { method: "POST" });
        if (!res.ok) return;
        sessionStorage.setItem(SESSION_OK_KEY, "1");
        // 不强制刷新页面，避免移动端 dev 下出现 RSC payload 中断（Load failed）
      } catch {
        // 网络抖动时不抛出，避免浏览器 unhandledRejection 打断页面
      }
    })();
  }, []);

  return null;
}
