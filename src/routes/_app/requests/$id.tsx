import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useDB, currentUser, actions } from "@/lib/demo/store";
import { can, roleLabel } from "@/lib/demo/roles";
import { prTotal, fmtMoney } from "@/lib/demo/calc";
import { pageHead } from "@/lib/demo/head";
import { matchSuppliers } from "@/lib/demo/ai";
import { PageHeader, Panel, Field, StatusBadge, Steps, Empty, Confirm, RiskBadge } from "@/components/biz/common";

export const Route = createFileRoute("/_app/requests/$id")({
  head: () => pageHead("采购需求详情", "采购需求基本信息、物资明细、审批流程与 AI 标准化记录。"),
  component: RequestDetail,
});

function RequestDetail() {
  const { id } = Route.useParams();
  const db = useDB();
  const user = currentUser(db);
  const navigate = useNavigate();
  const pr = db.requests.find((r) => r.id === id);
  const [matchOn, setMatchOn] = useState(false);
  if (!pr) return <Empty text="未找到该采购需求" />;
  const project = db.projects.find((p) => p.id === pr.projectId);
  const approval = db.approvals.filter((a) => a.bizId === pr.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  const rfq = db.rfqs.find((r) => r.prId === pr.id);
  const matches = matchSuppliers(pr, db);
  const total = prTotal(pr.items);

  return (
    <div>
      <PageHeader title={`${pr.code} ${pr.title}`} desc={`${project?.name ?? ""} · 提交于 ${pr.createdAt}`}
        actions={<>
          <Button variant="outline" asChild><Link to="/requests">返回列表</Link></Button>
          {(pr.status === "草稿" || pr.status === "已驳回") && can(user?.role, "pr.create") && <Button variant="outline" asChild><Link to="/requests/new" search={{ id: pr.id }}>编辑需求</Link></Button>}
          {(pr.status === "草稿" || pr.status === "已驳回") && can(user?.role, "pr.create") && <Button onClick={() => { actions.submitPR(pr.id); toast.success("已提交审批"); }}>提交审批</Button>}
          {pr.status === "审批中" && <Confirm title="撤回审批？" desc="撤回后需求回到草稿状态。" onConfirm={() => { actions.withdrawPR(pr.id); toast.success("已撤回"); }} trigger={<Button variant="outline">撤回审批</Button>} />}
          {["已批准", "询价中"].includes(pr.status) && <Button asChild><Link to="/rfq/new" search={{ prId: pr.id }}>发起询价</Link></Button>}
          <Button variant="outline" onClick={() => setMatchOn((v) => !v)}>{matchOn ? "收起智能匹配" : "智能匹配供应商"}</Button>
        </>} />
      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <Panel title="基本信息">
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="需求编号">{pr.code}</Field>
              <Field label="采购项目">{project?.name}</Field>
              <Field label="当前状态"><StatusBadge status={pr.status} /></Field>
              <Field label="需求部门">{pr.dept}</Field>
              <Field label="申请人">{pr.applicant}</Field>
              <Field label="采购类型">{pr.type}</Field>
              <Field label="计划采购日期">{pr.planDate}</Field>
              <Field label="交付地点">{pr.location}</Field>
              <Field label="物资类别">{pr.category}</Field>
              <div className="sm:col-span-3"><Field label="需求说明">{pr.desc}</Field></div>
            </div>
          </Panel>
          <Panel title="物资明细与预算">
            <div className="space-y-3">
              {pr.items.map((it, i) => (
                <div key={i} className="rounded-md border p-3">
                  <div className="grid gap-2 sm:grid-cols-4">
                    <Field label="物资名称">{it.name}</Field>
                    <Field label="规格型号">{it.spec}</Field>
                    <Field label="技术参数">{it.params}</Field>
                    <Field label="计量单位">{it.unit}</Field>
                    <Field label="采购数量">{it.qty}</Field>
                    <Field label="预计单价">{fmtMoney(it.price)}</Field>
                    <Field label="预计总金额">{fmtMoney(it.qty * it.price)}</Field>
                    <Field label="交付要求">{it.delivery}</Field>
                    <div className="sm:col-span-2"><Field label="质量标准">{it.quality}</Field></div>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between border-t pt-2 text-sm">
              <span className="text-muted-foreground">预算合计</span><span className="text-base font-semibold text-foreground">{fmtMoney(total)}</span>
            </div>
          </Panel>
          <Panel title="附件信息" bodyClass={pr.attachments.length ? "p-0" : undefined}>
            {pr.attachments.length === 0 ? <div className="text-sm text-muted-foreground">暂无附件</div> : pr.attachments.map((a) => (
              <div key={a} className="flex items-center justify-between border-b px-4 py-2 text-sm last:border-0">
                <span>{a}</span>
                <Button variant="outline" size="sm" onClick={() => toast.info("演示环境：附件下载已模拟")}>下载</Button>
              </div>
            ))}
          </Panel>
          <Panel title="审批流程">
            {approval ? (
              <div className="space-y-3">
                <Steps steps={approval.nodes} current={approval.current} />
                <div className="rounded-md bg-muted p-3 text-sm">
                  {approval.nodes.map((n, i) => (
                    <div key={i} className="flex flex-wrap items-center gap-2 border-b py-1.5 last:border-0">
                      <span className="font-medium">{n.name}</span><StatusBadge status={n.status} />
                      {n.handler && <span className="text-xs text-muted-foreground">{n.handler} · {n.at}</span>}
                      {n.comment && <span className="text-xs text-muted-foreground">意见：{n.comment}</span>}
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>流程编号 {approval.code} · 申请人 {approval.applicant} · {approval.createdAt}</span>
                  <Link to="/approvals" className="text-brand hover:underline">前往审批中心</Link>
                </div>
              </div>
            ) : <div className="text-sm text-muted-foreground">尚未提交审批。提交后将生成审批流程并在此展示。</div>}
          </Panel>
          <Panel title="AI 标准化记录">
            {pr.aiRecord ? <pre className="whitespace-pre-wrap font-sans text-sm text-foreground">{pr.aiRecord}</pre> : <div className="text-sm text-muted-foreground">该需求未使用 AI 需求标准化助手。可在新增/编辑页使用「AI 解析需求」。</div>}
          </Panel>
          <Panel title="操作日志" bodyClass="p-0">
            {pr.logs.map((l, i) => (
              <div key={i} className="grid grid-cols-[130px_minmax(0,1fr)] gap-2 border-b px-4 py-2 text-sm last:border-0">
                <span className="text-xs text-muted-foreground">{l.at}</span><span>{l.user}：{l.action}</span>
              </div>
            ))}
          </Panel>
        </div>
        <div className="space-y-4">
          {matchOn && (
            <Panel title="AI 供应商匹配（模拟）" extra={<span className="rounded-sm border border-info/25 bg-info-soft px-1.5 py-0.5 text-[11px] text-info">辅助筛选</span>}>
              <p className="text-xs text-muted-foreground">匹配分数仅用于辅助筛选，不能作为自动准入、自动淘汰或最终中标依据。</p>
              <div className="mt-3 space-y-2">
                {matches.map((m) => (
                  <div key={m.supplier.id} className="rounded-md border p-3">
                    <div className="flex items-center justify-between gap-2">
                      <Link to="/suppliers/$id" params={{ id: m.supplier.id }} className="truncate text-sm font-medium text-brand hover:underline">{m.supplier.name}</Link>
                      <span className="shrink-0 text-sm font-semibold text-foreground">{m.score} 分</span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full rounded-full bg-muted"><div className="h-1.5 rounded-full bg-brand" style={{ width: `${m.score}%` }} /></div>
                    <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                      {m.reasons.slice(0, 3).map((r) => <li key={r}>· 匹配原因：{r}</li>)}
                      {m.verify.slice(0, 2).map((r) => <li key={r} className="text-warning">· 需人工核实：{r}</li>)}
                      {m.risks.map((r) => <li key={r} className="text-destructive">· 风险提示：{r}</li>)}
                    </ul>
                    <div className="mt-2 flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => toast.info(`匹配依据：${m.dims.map((d) => `${d.name} ${d.score}`).join("；")}`)}>查看匹配依据</Button>
                      <Button variant="outline" size="sm" onClick={() => { toast.success("已记录人工确认（模拟）"); }}>人工确认</Button>
                    </div>
                  </div>
                ))}
                {matches.length === 0 && <div className="text-sm text-muted-foreground">没有经营范围匹配的供应商。</div>}
              </div>
            </Panel>
          )}
          <Panel title="关联业务">
            <div className="space-y-2 text-sm">
              {rfq ? <div className="flex items-center justify-between"><span>询价单 {rfq.code}</span><StatusBadge status={rfq.status} /></div> : <span className="text-muted-foreground">暂无关联询价单</span>}
              {rfq && <Button variant="outline" size="sm" className="w-full" asChild><Link to="/rfq/$id" params={{ id: rfq.id }}>查看询价与报价</Link></Button>}
              {db.contracts.filter((c) => c.prId === pr.id).map((c) => (
                <div key={c.id} className="flex items-center justify-between"><span>合同 {c.code}</span><RiskBadge level={c.risk} /></div>
              ))}
              <div className="border-t pt-2 text-xs text-muted-foreground">当前角色：{roleLabel(user?.role ?? "viewer")}</div>
            </div>
          </Panel>
          <Panel title="数据说明">
            <p className="text-xs leading-6 text-muted-foreground">本页所有企业、人员、金额与记录均为虚构的模拟数据，仅用于产品演示。审批与定标结论须由授权人员在流程审批中心完成。</p>
          </Panel>
        </div>
      </div>
    </div>
  );
}
