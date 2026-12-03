import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { LoginForm } from "@/components/LoginForm";
import { getAdminSession, isAdminAuthConfigured } from "@/lib/auth";

async function LoginGate() {
  await connection();
  const session = await getAdminSession();
  if (session) {
    redirect("/admin");
  }
  return <LoginForm authConfigured={isAdminAuthConfigured()} />;
}

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-neutral-50 px-4 py-12">
      <Suspense
        fallback={
          <div className="h-80 w-full max-w-sm animate-pulse rounded-2xl border border-neutral-200 bg-white" />
        }
      >
        <LoginGate />
      </Suspense>
    </main>
  );
}
