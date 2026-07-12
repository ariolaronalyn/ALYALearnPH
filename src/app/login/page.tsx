"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { Logo } from "@/components/Logo";

type Mode = "login" | "forgot-request" | "forgot-verify";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const res = await signIn("credentials", { email, password, redirect: false });
    setSubmitting(false);
    if (res?.ok) {
      router.push("/app");
    } else {
      setError(res?.error ?? "Invalid email or password.");
    }
  }

  async function handleOtpRequest(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    await fetch("/api/auth/otp/request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    setSubmitting(false);
    setMessage("If that email exists, a 6-digit code has been sent.");
    setMode("forgot-verify");
  }

  async function handleOtpVerify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const res = await fetch("/api/auth/otp/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, otp, newPassword }),
    });
    const data = await res.json();
    setSubmitting(false);
    if (!res.ok) {
      setError(data.error?.message ?? "Something went wrong.");
      return;
    }
    setMessage("Password updated. You can log in now.");
    setMode("login");
    setPassword("");
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-4 p-6">
      <Logo size={40} className="mx-auto mb-2" />
      <h1 className="text-2xl font-semibold">
        {mode === "login" ? "Log in" : "Forgot password"}
      </h1>

      {mode === "login" && (
        <>
          <button
            type="button"
            onClick={() => signIn("google", { callbackUrl: "/app" })}
            className="rounded border border-gray-300 px-4 py-2 text-sm font-medium"
          >
            Continue with Google
          </button>
          <div className="text-center text-xs text-gray-400">or</div>
          <form onSubmit={handleLogin} className="flex flex-col gap-3">
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="rounded border border-gray-300 px-3 py-2"
            />
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="rounded border border-gray-300 px-3 py-2"
            />
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button
              type="submit"
              disabled={submitting}
              className="rounded bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {submitting ? "Logging in…" : "Log in"}
            </button>
          </form>
          <button
            type="button"
            onClick={() => {
              setMode("forgot-request");
              setError(null);
              setMessage(null);
            }}
            className="text-sm text-gray-500 underline"
          >
            Forgot password?
          </button>
        </>
      )}

      {mode === "forgot-request" && (
        <form onSubmit={handleOtpRequest} className="flex flex-col gap-3">
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="rounded border border-gray-300 px-3 py-2"
          />
          <button
            type="submit"
            disabled={submitting}
            className="rounded bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {submitting ? "Sending…" : "Send code"}
          </button>
        </form>
      )}

      {mode === "forgot-verify" && (
        <form onSubmit={handleOtpVerify} className="flex flex-col gap-3">
          {message && <p className="text-sm text-gray-600">{message}</p>}
          <input
            type="text"
            inputMode="numeric"
            placeholder="6-digit code"
            value={otp}
            onChange={(e) => setOtp(e.target.value)}
            required
            minLength={6}
            maxLength={6}
            className="rounded border border-gray-300 px-3 py-2"
          />
          <input
            type="password"
            placeholder="New password (min 8 chars)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
            minLength={8}
            className="rounded border border-gray-300 px-3 py-2"
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={submitting}
            className="rounded bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {submitting ? "Saving…" : "Reset password"}
          </button>
        </form>
      )}

      {message && mode === "login" && <p className="text-sm text-green-600">{message}</p>}

      {mode !== "login" && (
        <button
          type="button"
          onClick={() => {
            setMode("login");
            setError(null);
          }}
          className="text-sm text-gray-500 underline"
        >
          Back to login
        </button>
      )}

      <p className="text-center text-sm text-gray-500">
        No account? <a href="/register" className="underline">Register</a>
      </p>
    </main>
  );
}
