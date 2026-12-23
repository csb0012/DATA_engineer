"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

const LINKS = [
  { href: "/", label: "대시보드", icon: "🏠" },
  { href: "/wrong", label: "오답노트", icon: "📕" },
  { href: "/import", label: "데이터 임포트", icon: "📥" },
];

export default function NavBar({ userEmail }: { userEmail: string | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function handleLogout() {
    const supabase = createClient();
    if (!supabase) return;
    setBusy(true);
    await supabase.auth.signOut();
    setBusy(false);
    router.replace("/login");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-1 px-3 sm:gap-2 sm:px-4">
        <Link href="/" className="flex shrink-0 items-center gap-1.5">
          <span className="text-lg">📚</span>
          <span className="text-sm font-extrabold tracking-tight text-slate-900 sm:text-base">
            정처기 필기 연습
          </span>
        </Link>

        <nav
          aria-label="주요 메뉴"
          className="flex min-w-0 flex-1 items-center justify-around gap-0.5 overflow-x-auto sm:justify-center sm:gap-1"
        >
          {LINKS.map((link) => {
            const active =
              link.href === "/"
                ? pathname === "/"
                : pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`flex min-h-[40px] items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[13px] font-semibold transition sm:px-3 sm:text-sm ${
                  active
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <span aria-hidden>{link.icon}</span>
                <span>{link.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5">
          {userEmail ? (
            <>
              <span className="hidden max-w-[160px] truncate text-xs text-slate-500 md:inline">
                {userEmail}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                disabled={busy}
                className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
              >
                {busy ? "…" : "로그아웃"}
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              로그인
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
