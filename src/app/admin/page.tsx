import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AdminDashboard } from "@/components/AdminDashboard";
import { getAdminSession } from "@/lib/auth";
import { getPublicSiteOrigin, getR2Env, isR2Configured } from "@/lib/env";
import { listVideosInR2 } from "@/lib/r2";
import { getLiveSiteConfig } from "@/lib/site-config";

async function AdminLoader() {
  await connection();
  const session = await getAdminSession();
  if (!session) {
    redirect("/login");
  }

  const [{ config, storageMode }, videos] = await Promise.all([
    getLiveSiteConfig(),
    listVideosInR2().catch(() => []),
  ]);

  const { bucketName, publicUrl } = getR2Env();

  return (
    <AdminDashboard
      initialConfig={config}
      initialVideos={videos}
      storageMode={storageMode}
      r2Configured={isR2Configured()}
      bucketName={bucketName}
      publicUrlConfigured={Boolean(publicUrl)}
      publicSiteOrigin={getPublicSiteOrigin()}
      adminUser={session.user}
    />
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-neutral-50 p-8">
          <div className="mx-auto h-64 max-w-5xl animate-pulse rounded-2xl border border-neutral-200 bg-white" />
        </div>
      }
    >
      <AdminLoader />
    </Suspense>
  );
}
