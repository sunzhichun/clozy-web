import type { CSSProperties, ReactNode } from "react";

export function DesktopPhoneFrame({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <div className="flex min-h-full flex-1 flex-col lg:min-h-screen lg:items-center lg:justify-center lg:bg-[radial-gradient(circle_at_top,_rgba(200,182,255,0.2),_transparent_34%),linear-gradient(180deg,#f7f7fb_0%,#eef3f1_100%)] lg:px-6 lg:py-8">
      <div
        className="flex min-h-full flex-1 flex-col lg:relative lg:h-[852px] lg:w-[393px] lg:flex-none lg:overflow-hidden lg:rounded-[3.4rem] lg:border-[10px] lg:border-[#111214] lg:bg-[var(--background)] lg:shadow-[0_30px_80px_rgba(15,23,42,0.22)] lg:[transform:translateZ(0)]"
        style={
          {
            "--app-viewport-height": "100dvh",
          } as CSSProperties
        }
      >
        <div className="pointer-events-none hidden lg:absolute lg:left-1/2 lg:top-3 lg:z-30 lg:block lg:h-8 lg:w-32 lg:-translate-x-1/2 lg:rounded-full lg:bg-[#111214] lg:shadow-[0_8px_18px_rgba(0,0,0,0.16)]" />
        <div className="pointer-events-none hidden lg:absolute lg:inset-[6px] lg:block lg:rounded-[2.9rem] lg:ring-1 lg:ring-white/45" />
        <div className="flex min-h-full flex-1 flex-col lg:min-h-0 lg:[--app-viewport-height:852px]">
          {children}
        </div>
      </div>
    </div>
  );
}
