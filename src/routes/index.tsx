import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Building2, ShieldCheck, Sparkles, Workflow } from "lucide-react";
import { Button } from "@/components/ui/button";
import { actions } from "@/lib/demo/store";
import { ROLES } from "@/lib/demo/roles";
import type { RoleId } from "@/lib/demo/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "登录 · AI供应智能核算系统" },
      { name: "description", content: "AI供应智能核算系统演示入口：选择演示角色，体验采购需求、供应商匹配、询价比价与合同审查的完整业务闭环。" },
      { property: "og:title", content: "AI供应智能核算系统" },
      { property: "og:description", content: "让供应链协同更透明，让采购决策更智能。" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Login,
});

const LOGIN_ROLES: RoleId[] = ["group_admin", "purchase_manager", "purchase_staff", "legal", "project_lead"];

function Login() {
  const navigate = useNavigate();
  const [role, setRole] = useState<RoleId>("purchase_staff");
  const enter = () => {
    actions.login(role);
    navigate({ to: "/dashboard" });
  };
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <section className="flex flex-col justify-between bg-primary p-8 text-primary-foreground sm:p-12">
        <div className="flex items-center gap-2">
          <div className="flex size-9 items-center justify-center rounded-sm bg-brand text-sm font-bold">AI</div>
          <div>
            <div className="font-semibold">AI供应智能核算系统</div>
            <div className="text-xs opacity-70">Construction Supply Chain Intelligence Platform</div>
          </div>
        </div>
        <div className="my-10 max-w-xl">
          <h1 className="text-3xl font-semibold leading-snug sm:text-4xl">让供应链协同更透明，<br />让采购决策更智能。</h1>
          <p className="mt-5 text-sm leading-7 opacity-85">
            AI供应智能核算系统是一套面向大型工程建设及制造企业的 AI 供应链协同平台。通过采购需求标准化、供应商智能匹配、询价比价、合同风险审查和企业知识管理，帮助企业提升供应链业务协同效率和管理透明度。
          </p>
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {[
              { icon: Sparkles, t: "AI 辅助", d: "理解、提取、分析，辅助决策" },
              { icon: Workflow, t: "规则引擎", d: "关键业务规则确定性执行" },
              { icon: ShieldCheck, t: "人工审核", d: "重要决策由授权人员确认" },
            ].map((x) => (
              <div key={x.t} className="rounded-md border border-primary-foreground/20 p-3">
                <x.icon className="size-5 opacity-90" />
                <div className="mt-2 text-sm font-medium">{x.t}</div>
                <div className="mt-1 text-xs opacity-75">{x.d}</div>
              </div>
            ))}
          </div>
        </div>
        <p className="text-xs opacity-60">本 Demo 使用模拟数据，不连接真实企业采购、财务、合同或 ERP 系统。真实生产部署需根据企业信息化架构进行接口适配、身份认证、数据权限、网络安全和私有化部署设计。</p>
      </section>
      <section className="flex items-center justify-center bg-background p-6 sm:p-12">
        <div className="w-full max-w-md rounded-md border bg-card p-6 shadow-sm">
          <div className="flex items-center gap-2 text-sm text-muted-foreground"><Building2 className="size-4" /> 中建西部建设集团（演示组织）</div>
          <h2 className="mt-3 text-xl font-semibold text-foreground">选择演示身份</h2>
          <p className="mt-1 text-sm text-muted-foreground">无需账号密码，选择角色即可进入。不同角色拥有不同菜单与审批权限。</p>
          <div className="mt-5 space-y-2" role="radiogroup" aria-label="演示角色">
            {LOGIN_ROLES.map((id) => {
              const r = ROLES.find((x) => x.id === id);
              if (!r) return null;
              return (
                <button key={id} role="radio" aria-checked={role === id} onClick={() => setRole(id)}
                  className={cn("flex w-full items-start gap-3 rounded-md border px-3 py-2.5 text-left transition-colors", role === id ? "border-brand bg-accent" : "hover:bg-muted")}>
                  <span className={cn("mt-1 size-3.5 shrink-0 rounded-full border-2", role === id ? "border-brand bg-brand" : "border-input")} />
                  <span>
                    <span className="block text-sm font-medium text-foreground">{r.label}</span>
                    <span className="block text-xs text-muted-foreground">{r.desc}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <Button className="mt-5 w-full" size="lg" onClick={enter}>进入演示系统</Button>
          <p className="mt-3 text-center text-xs text-muted-foreground">建议以「采购专员」开始，按「产品演示导览」完成 16 步业务闭环</p>
        </div>
      </section>
    </div>
  );
}
