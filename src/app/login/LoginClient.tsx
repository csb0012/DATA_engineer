"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Mode = "login" | "signup";

function translateAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) {
    return "이메일 또는 비밀번호가 올바르지 않습니다.";
  }
  if (m.includes("email not confirmed")) {
    return "이메일 인증이 아직 완료되지 않았습니다. 메일함의 인증 링크를 클릭해 주세요.";
  }
  if (m.includes("user already registered") || m.includes("already been registered")) {
    return "이미 가입된 이메일입니다. 로그인 탭을 이용해 주세요.";
  }
  if (m.includes("password should be at least")) {
    return "비밀번호는 6자 이상이어야 합니다.";
  }
  if (m.includes("unable to validate email") || m.includes("invalid email")) {
    return "이메일 형식을 확인해 주세요.";
  }
  if (m.includes("rate limit") || m.includes("too many") || m.includes("over_email_send_rate_limit")) {
    return "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.";
  }
  if (m.includes("signups not allowed") || m.includes("signup is disabled")) {
    return "현재 회원가입이 비활성화되어 있습니다. Supabase 대시보드의 Authentication 설정을 확인하세요.";
  }
  return message;
}

export default function LoginClient({
  next,
  initialError,
}: {
  next: string;
  initialError: string | null;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [message, setMessage] = useState<string | null>(null);

  function switchMode(nextMode: Mode) {
    setMode(nextMode);
    setError(null);
    setMessage(null);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setMessage(null);

    const supabase = createClient();
    if (!supabase) {
      setError("Supabase 환경변수가 설정되지 않았습니다.");
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError("이메일을 입력해 주세요.");
      return;
    }
    if (password.length < 6) {
      setError("비밀번호는 6자 이상이어야 합니다.");
      return;
    }

    setBusy(true);
    try {
      if (mode === "signup") {
        if (password !== confirm) {
          setError("비밀번호 확인이 일치하지 않습니다.");
          return;
        }
        // Redirect URLs 에 "<도메인>/auth/callback" 만 등록하면 되도록 쿼리 없이 보낸다.
        const redirectTo = `${window.location.origin}/auth/callback`;
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: { emailRedirectTo: redirectTo },
        });

        if (signUpError) {
          setError(translateAuthError(signUpError.message));
          return;
        }

        if (data.session) {
          // 이메일 인증이 꺼져 있으면 바로 로그인된다.
          router.replace(next);
          router.refresh();
          return;
        }

        setMessage(
          "가입 확인 메일을 보냈습니다! 메일함에서 인증 링크를 클릭한 뒤 로그인하세요. (메일이 안 보이면 스팸함도 확인해 주세요.)"
        );
        setPassword("");
        setConfirm("");
        return;
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (signInError) {
        setError(translateAuthError(signInError.message));
        return;
      }

      router.replace(next);
      router.refresh();
    } catch {
      setError("네트워크 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-5 text-center">
          <div className="text-4xl">📚</div>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">
            정처기 필기 연습
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            PC와 폰에서 풀이 기록·오답을 자동으로 동기화합니다.
          </p>
        </div>

        <div className="card p-5 sm:p-6">
          <div className="mb-4 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => switchMode("login")}
              className={`min-h-[44px] rounded-lg text-sm font-bold transition ${
                mode === "login"
                  ? "bg-white text-indigo-700 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              로그인
            </button>
            <button
              type="button"
              onClick={() => switchMode("signup")}
              className={`min-h-[44px] rounded-lg text-sm font-bold transition ${
                mode === "signup"
                  ? "bg-white text-indigo-700 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              회원가입
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label
                htmlFor="email"
                className="mb-1 block text-xs font-semibold text-slate-600"
              >
                이메일
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                inputMode="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1 block text-xs font-semibold text-slate-600"
              >
                비밀번호 {mode === "signup" ? "(6자 이상)" : ""}
              </label>
              <input
                id="password"
                type="password"
                required
                minLength={6}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input"
              />
            </div>

            {mode === "signup" ? (
              <div>
                <label
                  htmlFor="confirm"
                  className="mb-1 block text-xs font-semibold text-slate-600"
                >
                  비밀번호 확인
                </label>
                <input
                  id="confirm"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  placeholder="비밀번호를 한 번 더 입력"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className="input"
                />
              </div>
            ) : null}

            {error ? (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium leading-relaxed text-rose-700">
                {error}
              </p>
            ) : null}

            {message ? (
              <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-medium leading-relaxed text-emerald-800">
                {message}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={busy}
              className="btn-primary w-full !py-3 text-[15px]"
            >
              {busy
                ? "처리 중..."
                : mode === "login"
                  ? "로그인"
                  : "회원가입"}
            </button>
          </form>

          <p className="mt-4 text-center text-[11px] leading-relaxed text-slate-400">
            {mode === "signup"
              ? "회원가입 후 인증 메일이 오면 링크를 눌러 인증을 마쳐 주세요. 인증 후 로그인하면 PC·폰에서 같은 기록을 볼 수 있습니다."
              : "계정은 Supabase 무료 프로젝트에 안전하게 저장됩니다."}
          </p>
        </div>
      </div>
    </div>
  );
}
