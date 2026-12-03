import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useDB, currentUser, actions } from "@/lib/demo/store";
import { can, roleLabel } from "@/lib/demo/roles";
import { fmtMoney } from "@/lib/demo/calc";
import { matchSuppliers } from "@/lib/demo/ai";
import { pageHead } from "@/lib/demo/head";
import { PageHeader, Panel, Field, inputCls, Select, Empty, StatusBadge } from "@/components/biz/common";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/rfq/new")({
  validateSearch: (s: Record<string, unknown>): { prId?: string } => (typeof s["prId"] === "string" ? { prId: s["prId"] } : {}),
  head: () => pageHead("创建询价单", "选择采购需求与符合条件的供应商，生成标准化询价单。"),
  component: NewRFQ,
});

function NewRFQ() {
  const { prId } = Route.useSearch();
  const db = useDB();
  const user = currentUser(db);
  const navigate = useNavigate();
  const candidates = useMemo(() => db.requests.filter((r) => ["已批准", "询价中", "已驳回"].includes(r.status) || r.id === prId), [db.requests, prId]);
  const [selected, setSelected] = useState(prId ?? candidates[0]?.id ?? "");
  const pr = db.requests.find((r) => r.id === selected);
  const [picked, setPicked] = useState<string[]>([]);
  const [deadline, setDeadline] = useState("2026-12-12");
  const [err, setErr] = useState("");
  const matches = useMemo(() => (pr ? matchSuppliers(pr, db) : []), [pr, db]);

  const create = () => {
    if (!pr) return setErr("请选择采购需求");
    if (picked.length < 2) return setErr("请至少选择 2 家供应商（制度要求不少于 3 家，演示可先选 2 家）");
    if (!deadline) return setErr("请填写询价截止时间");
    setErr("");
    const id = actions.createRFQ(pr.id, picked, deadline);
    toast.success("询价单已创建");
    navigate({ to: "/rfq/$id", params: { id } });
  };

  return (
    <div>
      <PageHeader title="创建询价单" desc="系统自动从采购需求提取物资、规格、数量、交付要求，并推荐符合条件的供应商。"
        actions={<><Button variant="outline" asChild><Link to="/rfq">返回列表</Link></Button><Button onClick={create}>生成询价单</Button></>} />
      <div className="grid gap-4 xl:grid-cols-[1fr_420px]">
        <div className="space-y-4">
          <Panel title="选择采购需求">
            <Select value={selected} onChange={(v) => { setSelected(v); setPicked([]); }} options={candidates.map((r) => ({ value: r.id, label: `${r.code} ${r.title}（${r.status}）` }))} placeholder="请选择采购需求" aria-label="选择采购需求" />
            {pr ? (
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <Field label="采购物资">{pr.items[0]?.name}</Field>
                <Field label="规格参数">{pr.items[0]?.spec} / {pr.items[0]?.params}</Field>
                <Field label="数量">{pr.items[0]?.qty} {pr.items[0]?.unit}</Field>
                <Field label="交付地点">{pr.location}</Field>
                <Field label="交付周期要求">{pr.items[0]?.delivery || "按需求说明"}</Field>
                <Field label="质量标准">{pr.items[0]?.quality}</Field>
                <Field label="预算金额">{fmtMoney(pr.items.reduce((a, i) => a + i.qty * i.price, 0))}</Field>
                <Field label="需求状态"><StatusBadge status={pr.status} /></Field>
              </div>
            ) : <div className="mt-3 text-sm text-muted-foreground">请先选择一条采购需求。</div>}
          </Panel>
          <Panel title="选择供应商" extra={<span className="text-xs text-muted-foreground">已选 {picked.length} 家</span>}>
            {matches.length === 0 && <Empty text="当前采购需求暂无经营范围匹配的供应商" />}
            <div className="space-y-2">
              {matches.map((m) => (
                <button key={m.supplier.id} type="button" onClick={() => setPicked((p) => (p.includes(m.supplier.id) ? p.filter((x) => x !== m.supplier.id) : [...p, m.supplier.id]))}
                  className={cn("grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md border px-3 py-2 text-left", picked.includes(m.supplier.id) ? "border-brand bg-accent" : "hover:bg-muted")}>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-foreground">{m.supplier.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{m.supplier.city} · 资质{m.supplier.qualStatus} · 履约{m.supplier.perf} · 合作 {m.supplier.coopCount} 次</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-sm font-semibold text-foreground">{m.score}</span>
                    <span className="block text-[11px] text-muted-foreground">{picked.includes(m.supplier.id) ? "已选择" : "匹配分"}</span>
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">匹配分仅用于辅助筛选，不构成准入或淘汰依据；资质异常供应商需人工核实后再邀请。</p>
          </Panel>
          {err && <div className="rounded-md border border-destructive/30 bg-danger-soft px-3 py-2 text-sm text-destructive">{err}</div>}
        </div>
        <div className="space-y-4">
          <Panel title="询价单设置">
            <div className="space-y-3">
              <Field label="询价截止时间 *"><input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} className={inputCls} /></Field>
              <Field label="报价口径">含税单价 + 运输费用 + 装卸费用，统一换算综合采购成本</Field>
              <Field label="邀请方式">系统内发送询价邀请（演示环境为模拟发送）</Field>
            </div>
            <Button className="mt-3 w-full" onClick={create} disabled={!can(user?.role, "rfq.manage")}>生成询价单并发送邀请</Button>
            {!can(user?.role, "rfq.manage") && <p className="mt-2 text-xs text-destructive">当前角色「{roleLabel(user?.role ?? "viewer")}」无询价管理权限</p>}
          </Panel>
          <Panel title="业务闭环提示">
            <ol className="space-y-1.5 text-xs leading-6 text-muted-foreground">
              <li>1. 创建询价单（本页）</li>
              <li>2. 发送询价邀请</li>
              <li>3. 供应商报价录入 / AI 报价结构化</li>
              <li>4. 同口径比价 + AI 分析</li>
              <li>5. 人工确认采购建议 → 生成合同</li>
            </ol>
          </Panel>
        </div>
      </div>
    </div>
  );
}
