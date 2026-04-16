import { redirect } from "next/navigation";

import { BottomNav } from "@/components/app-shell/BottomNav";
import { createClient } from "@/lib/supabase/server";

export default async function AppShellLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      redirect("/onboarding");
    }
  } catch {
    redirect("/onboarding");
  }

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <div className="mx-auto flex min-h-0 w-full max-w-[393px] flex-1 flex-col">
        <div className="flex min-h-0 flex-1 flex-col lg:overflow-y-auto lg:overscroll-contain">
          {children}
        </div>
        <BottomNav />
      </div>
    </div>
  );
}
