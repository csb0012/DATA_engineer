import type { Metadata, Viewport } from "next";
import "./globals.css";
import { createClient } from "@/lib/supabase/server";
import NavBar from "@/components/NavBar";

export const preferredRegion = "icn1";

export const metadata: Metadata = {
  title: "정처기 필기 연습",
  description:
    "정보처리기사 필기 기출·연습문제 풀이, 실전 모의고사, 오답노트, 무료 AI 해설 DB 캐싱",
  applicationName: "정처기 필기 연습",
  appleWebApp: {
    capable: true,
    title: "정처기 연습",
    statusBarStyle: "default",
  },
  formatDetection: { telephone: false },
  other: {
    // iOS Safari '홈 화면에 추가' 시 전체 화면(standalone) 앱처럼 실행
    "apple-mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#4f46e5",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  let email: string | null = null;
  if (supabase) {
    // NavBar 이메일 표시 전용이므로 원격 Auth 왕복 없이 로컬 JWT 세션만 읽는다.
    // 실제 접근 제어는 각 페이지/API의 getUser() 와 Supabase RLS 가 담당한다.
    const {
      data: { session },
    } = await supabase.auth.getSession();
    email = session?.user?.email ?? null;
  }

  return (
    <html lang="ko">
      <body className="min-h-screen w-full max-w-full overflow-x-clip bg-slate-50 font-sans text-slate-900 antialiased">
        {supabase ? <NavBar userEmail={email} /> : null}
        <main className="min-h-[calc(100vh-3.5rem)] w-full max-w-full overflow-x-clip">
          {children}
        </main>
      </body>
    </html>
  );
}
