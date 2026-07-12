import { Logo } from "@/components/Logo";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
      <Logo size={56} />
      <p className="max-w-sm text-gray-500">A Learning Yaya for your Anak. Marketing content lands in Phase 8+.</p>
      <div className="flex gap-4">
        <a href="/register" className="rounded bg-black px-4 py-2 text-sm font-medium text-white">
          Start for Free
        </a>
        <a href="/login" className="rounded border border-gray-300 px-4 py-2 text-sm font-medium">
          Log in
        </a>
      </div>
    </main>
  );
}
