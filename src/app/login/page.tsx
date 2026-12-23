import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import SetupNotice from "@/components/SetupNotice";
import LoginClient from "./LoginClient";

export const dynamic = "force-dynamic";
export const preferredRegion = "icn1";

function safeNext(value: string | undefined): string {
  if (!value) return "/";
  if (!value.startsWith("/") || value.startsWith("//")) return "/";
  // 로그인한 상태에서 /login 으로 다시 보내면 무한 리디렉션이 되므로 대시보드로 보낸다.
  if (value === "/login" || value.startsWith("/login?") || value.startsWith("/login/"))
    return "/";
  return value;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const supabase = await createClient();
  if (!supabase) return <SetupNotice />;

  const [params, userRes] = await Promise.all([
    searchParams,
    supabase.auth.getUser(),
  ]);
  const next = safeNext(params.next);
  const user = userRes.data.user;
  if (user) redirect(next);

  return (
    <LoginClient
      next={next}
      initialError={
        params.error === "auth"
          ? "이메일 인증 링크가 만료되었거나 유효하지 않습니다. 다시 로그인하거나 회원가입을 다시 시도해 주세요."
          : null
      }
    />
  );
}
