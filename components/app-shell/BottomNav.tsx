"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  {
    href: "/wardrobe",
    label: "衣橱",
    Icon: IconWardrobe,
  },
  {
    href: "/fitting",
    label: "试衣",
    Icon: IconFitting,
  },
  {
    href: "/calendar",
    label: "穿搭",
    Icon: IconCalendar,
  },
] as const;

function IconFitting({ active }: { active: boolean }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      className={active ? "text-[var(--foreground)]" : "text-[color:var(--muted)]"}
      aria-hidden
    >
      <circle cx="12" cy="8" r="3.5" />
      <path d="M6 20v-1.2c0-2.8 2.2-5 5-5h2c2.8 0 5 2.2 5 5V20" />
    </svg>
  );
}

function IconWardrobe({ active }: { active: boolean }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={active ? "text-[var(--foreground)]" : "text-[color:var(--muted)]"}
      aria-hidden
    >
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  );
}

function IconCalendar({ active }: { active: boolean }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={active ? "text-[var(--foreground)]" : "text-[color:var(--muted)]"}
      aria-hidden
    >
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18" />
      <path d="M8 3v4M16 3v4" />
    </svg>
  );
}

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      className="sticky bottom-0 z-20 bg-[#ffffff] pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-4px_16px_rgba(15,23,42,0.08)] lg:static lg:shrink-0"
      aria-label="主导航"
    >
      <ul className="mx-auto flex max-w-[393px] justify-around px-2">
        {tabs.map(({ href, label, Icon }) => {
          const active =
            pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href}>
              <Link
                href={href}
                className={`flex min-w-[4.5rem] flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "text-[var(--foreground)]"
                    : "text-[color:var(--muted)]"
                }`}
              >
                <Icon active={active} />
                {active ? (
                  <span
                    className="h-0.5 w-6 rounded-full bg-[var(--accent-mint)]"
                    aria-hidden
                  />
                ) : (
                  <span className="h-0.5 w-6" aria-hidden />
                )}
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
