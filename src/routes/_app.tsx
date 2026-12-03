import { ClientOnly, Outlet, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { AppShell } from "@/components/biz/shell";
import { useDB } from "@/lib/demo/store";

export const Route = createFileRoute("/_app")({
  component: AppLayout,
});

function Loading() {
  return <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">正在加载演示数据…</div>;
}

function AppLayout() {
  return (
    <ClientOnly fallback={<Loading />}>
      <Guarded />
    </ClientOnly>
  );
}

function Guarded() {
  const db = useDB();
  const navigate = useNavigate();
  useEffect(() => {
    if (!db.sessionUserId) navigate({ to: "/" });
  }, [db.sessionUserId, navigate]);
  if (!db.sessionUserId) return <Loading />;
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}
