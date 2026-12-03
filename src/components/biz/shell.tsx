import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { Bell, BookOpen, ChartPie, ClipboardList, FileSignature, GitPullRequestArrow, HelpCircle, LayoutDashboard, Library, LogOut, Menu, RotateCcw, Scale, Search, Settings, Truck, UserCog } from "lucide-react";
import { toast } from "sonner";
import { useDB, actions, currentUser } from "@/lib/demo/store";
import { ROLES, canModule, roleLabel } from "@/lib/demo/roles";
import type { ModuleKey, RoleId } from "@/lib/demo/types";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Confirm } from "./common";
import { Assistant } from "./assistant";

export const NAV: { key: ModuleKey; label: string; to: string; icon: typeof LayoutDashboard }[] = [
  { key: "dashboard", label: "工作台", to: "/dashboard", icon: LayoutDashboard },
  { key: "requests", label: "采购需求管理", to: "/requests", icon: ClipboardList },
  { key: "suppliers", label: "供应商管理", to: "/suppliers", icon: Truck },
  { key: "rfq", label: "智能询价比价", to: "/rfq", icon: Scale },
  { key: "contracts", label: "合同与风险管理", to: "/contracts", icon: FileSignature },
  { key: "knowledge", label: "AI 供应链知识库", to: "/knowledge", icon: Library },
  { key: "analytics", label: "数据分析中心", to: "/analytics", icon: ChartPie },
  { key: "approvals", label: "流程审批中心", to: "/approvals", icon: GitPullRequestArrow },
  { key: "system", label: "系统管理", to: "/system", icon: Settings },
];

export function AppShell({ children }: { children: ReactNode }) {
  const db = useDB();
  const user = currentUser(db);
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [mobileNav, setMobileNav] = useState(false);
  const [assistant, setAssistant] = useState(false);
  const [q, setQ] = useState("");

  useEffect(() => setMobileNav(false), [path]);

  const todo = db.approvals.filter((a) => a.status === "审批中" && a.nodes[a.current]?.role === user?.role);
  const results = useMemo(() => {
    const k = q.trim();
    if (!k) return [];
    return [
      ...db.requests.filter((r) => (r.title + r.code).includes(k)).map((r) => ({ label: `${r.code} ${r.title}`, kind: "采购需求", go: () => navigate({ to: "/requests/$id", params: { id: r.id } }) })),
      ...db.suppliers.filter((s) => s.name.includes(k)).map((s) => ({ label: s.name, kind: "供应商", go: () => navigate({ to: "/suppliers/$id", params: { id: s.id } }) })),
      ...db.rfqs.filter((r) => r.code.includes(k)).map((r) => ({ label: r.code, kind: "询价单", go: () => navigate({ to: "/rfq/$id", params: { id: r.id } }) })),
      ...db.contracts.filter((c) => (c.name + c.code).includes(k)).map((c) => ({ label: `${c.code} ${c.name}`, kind: "合同", go: () => navigate({ to: "/contracts/$id", params: { id: c.id } }) })),
    ].slice(0, 8);
  }, [q, db, navigate]);

  if (!user) return null;
  const org = db.orgs.find((o) => o.id === user.orgId);

  const sidebar = (
    <nav className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex h-14 items-center gap-2 border-b border-sidebar-border px-4">
        <div className="flex size-8 items-center justify-center rounded-sm bg-sidebar-primary text-xs font-bold text-sidebar-primary-foreground">AI</div>
        <div className="min-w-0 leading-tight">
          <div className="truncate text-sm font-semibold text-sidebar-accent-foreground">AI供应智能核算系统</div>
          <div className="truncate text-[10px] opacity-70">Supply Chain Intelligence</div>
        </div>
      </div>
      <div className="flex-1 space-y-0.5 overflow-y-auto p-2">
        {NAV.map((n) => {
          const allowed = canModule(user.role, n.key);
          const active = path === n.to || path.startsWith(n.to + "/");
          return (
            <Link key={n.key} to={n.to} className={cn("flex items-center gap-2.5 rounded-sm px-3 py-2 text-sm transition-colors", active ? "bg-sidebar-primary text-sidebar-primary-foreground" : "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground", !allowed && "opacity-45")}>
              <n.icon className="size-4 shrink-0" />
              <span className="flex-1 truncate">{n.label}</span>
              {n.key === "approvals" && todo.length > 0 && <span className="rounded-full bg-destructive px-1.5 text-[10px] text-destructive-foreground">{todo.length}</span>}
              {!allowed && <span className="text-[10px]">无权限</span>}
            </Link>
          );
        })}
      </div>
      <Link to="/tour" className="m-2 flex items-center gap-2 rounded-sm border border-sidebar-border px-3 py-2 text-xs hover:bg-sidebar-accent"><BookOpen className="size-4" /> 产品演示导览（16 步）</Link>
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="sticky top-0 hidden h-screen w-56 shrink-0 lg:block">{sidebar}</aside>
      {mobileNav && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-foreground/40" onClick={() => setMobileNav(false)} />
          <aside className="absolute inset-y-0 left-0 w-60">{sidebar}</aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-card px-3 sm:px-5">
          <button className="lg:hidden" onClick={() => setMobileNav(true)} aria-label="打开导航"><Menu className="size-5" /></button>
          <div className="hidden min-w-0 xl:block">
            <div className="truncate text-sm font-medium text-foreground">{org?.name ?? "中建西部建设集团（演示组织）"}</div>
            <div className="text-[11px] text-muted-foreground">组织级数据隔离 · 当前数据范围：全部项目</div>
          </div>
          <div className="relative ml-auto w-full max-w-xs">
            <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="全局搜索：需求 / 供应商 / 合同" className="h-9 w-full rounded-md border border-input bg-background pl-8 pr-2 text-sm outline-hidden focus:border-ring" aria-label="全局搜索" />
            {q && (
              <div className="absolute left-0 right-0 top-10 z-50 rounded-md border bg-popover p-1 shadow-lg">
                {results.length === 0 ? <div className="px-3 py-2 text-sm text-muted-foreground">未找到相关记录</div> : results.map((r, i) => (
                  <button key={i} onClick={() => { r.go(); setQ(""); }} className="flex w-full items-center gap-2 rounded-sm px-3 py-2 text-left text-sm hover:bg-accent">
                    <span className="shrink-0 rounded-sm bg-muted px-1 text-[10px] text-muted-foreground">{r.kind}</span><span className="truncate">{r.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <Popover>
            <PopoverTrigger className="relative rounded-md p-2 hover:bg-muted" aria-label="消息通知">
              <Bell className="size-4" />
              {todo.length > 0 && <span className="absolute right-1 top-1 size-2 rounded-full bg-destructive" />}
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80 p-0">
              <div className="border-b px-3 py-2 text-sm font-semibold">消息通知</div>
              <div className="max-h-80 overflow-y-auto">
                {todo.map((a) => <Link key={a.id} to="/approvals" className="block border-b px-3 py-2 text-sm hover:bg-muted"><span className="text-warning">[待办]</span> {a.type}：{a.title}</Link>)}
                {db.risks.slice(0, 4).map((r) => <a key={r.id} href={r.link} className="block border-b px-3 py-2 text-sm hover:bg-muted"><span className="text-destructive">[{r.type}]</span> {r.target}：{r.desc}</a>)}
              </div>
            </PopoverContent>
          </Popover>
          <Link to="/tour" className="hidden rounded-md p-2 hover:bg-muted sm:block" aria-label="帮助中心"><HelpCircle className="size-4" /></Link>
          <DropdownMenu>
            <DropdownMenuTrigger className="flex items-center gap-2 rounded-md px-2 py-1 hover:bg-muted">
              <div className="flex size-8 items-center justify-center rounded-full bg-primary text-sm text-primary-foreground">{user.name.slice(0, 1)}</div>
              <div className="hidden text-left leading-tight sm:block">
                <div className="text-sm font-medium">{user.name}</div>
                <div className="text-[11px] text-brand">演示角色：{roleLabel(user.role)}</div>
              </div>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="flex items-center gap-1.5"><UserCog className="size-4" /> 切换演示角色</DropdownMenuLabel>
              {ROLES.map((r) => (
                <DropdownMenuItem key={r.id} onClick={() => { actions.switchRole(r.id as RoleId); toast.success(`已切换为「${r.label}」`); }} className={cn(r.id === user.role && "font-semibold text-brand")}>
                  {r.label}{r.id === user.role && " ✓"}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => { actions.logout(); navigate({ to: "/" }); }}><LogOut className="size-4" /> 退出登录</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>
        <div className="border-b bg-warning-soft px-5 py-1 text-xs text-warning">演示环境 · 本系统使用模拟数据，不连接真实企业采购、财务、合同或 ERP 系统</div>
        <main className="flex-1 p-3 sm:p-5">{children}</main>
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t bg-card px-5 py-2 pr-44 text-xs text-muted-foreground">
          <span>AI供应智能核算系统 V1.0 Demo · 数据更新时间：实时（本地模拟）· 系统状态：<span className="text-success">正常</span></span>
          <Confirm title="重置演示数据？" desc="将清除所有新增和修改的数据，恢复为初始演示数据。此操作不可撤销。" danger onConfirm={() => { actions.reset(); toast.success("演示数据已重置"); }}
            trigger={<button className="flex items-center gap-1 hover:text-foreground"><RotateCcw className="size-3" /> 重置演示数据</button>} />
        </footer>
      </div>
      <Assistant open={assistant} setOpen={setAssistant} />
      <OpenAssistantBridge onOpen={() => setAssistant(true)} />
    </div>
  );
}

/** 页面中的「打开 AI 助手」按钮通过自定义事件唤起助手。 */
function OpenAssistantBridge({ onOpen }: { onOpen: () => void }) {
  useEffect(() => {
    window.addEventListener("open-assistant", onOpen);
    return () => window.removeEventListener("open-assistant", onOpen);
  }, [onOpen]);
  return null;
}
export const openAssistant = () => window.dispatchEvent(new Event("open-assistant"));
