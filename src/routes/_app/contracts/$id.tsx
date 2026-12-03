import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useDB, currentUser, actions } from "@/lib/demo/store";
import { can, roleLabel } from "@/lib/demo/roles";
import { fmtMoney } from "@/lib/demo/calc";
import { pageHead } from "@/lib/demo/head";
import { PageHeader, Panel, Field, StatusBadge, RiskBadge, Steps, Empty, DemoTag } from "@/components/biz/common";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/contracts/$id")({
  head: () => pageHead("合同详情", "合同基本信息、条款原文、AI 风险审查与审核流程。"),
  component: ContractDetail,
});

function ContractDetail() {
  const { id } = Route.useParams();
  const db = useDB();
  const user = currentUser(db);
  const c = db.contracts.find((x) => x.id === id);
  const [active, setActive] = useState("");
  const [draft, setDraft] = useState<Record<string, string>>({});
  if (!c) return <Empty text="未找到该合同" />;
  const s = db.suppliers.find((x) => x.id === c.supplierId);
  const pr = db.requests.find((x) => x.id === c.prId);
  const approval = db.approvals.filter((a) => a.bizId === c.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  const canManage = can(user?.role, "contract.manage");

  const locate = (clauseId: string) => {
    setActive(clauseId);
    document.getElementById("cl-" + clauseId)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <div>
      <PageHeader title={`${c.code} ${c.name}`} desc={`供应商：${s?.name ?? "—"} · 项目：${db.projects.find((p) => p.id === c.projectId)?.name ?? "—"}`}
        actions={<>
          <Button variant="outline" asChild><Link to="/contracts">返回列表</Link></Button>
          {!c.reviewed && canManage && <Button onClick={() => { actions.aiReviewContract(c.id); toast.success("AI 审查完成，请逐项人工确认"); }}>AI 合同审查</Button>}
          {c.reviewed && c.status === "草稿" && canManage && <Button onClick={() => { actions.submitContract(c.id); toast.success("已提交合同审核"); }}>提交合同审核</Button>}
        </>} />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <StatusBadge status={c.status} /><RiskBadge level={c.risk} /><DemoTag />
        <span className="text-xs text-muted-foreground">当前角色：{roleLabel(user?.role ?? "viewer")}</span>
      </div>
      <div className="grid gap-4 xl:grid-cols-[1fr_400px]">
        <div className="space-y-4">
          <Panel title="合同基本信息">
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="合同编号">{c.code}</Field>
              <Field label="合同名称">{c.name}</Field>
              <Field label="合同金额（含税）">{fmtMoney(c.amount)}</Field>
              <Field label="签订日期">{c.signDate}</Field>
              <Field label="合同有效期">{c.validUntil || <span className="text-warning">未约定</span>}</Field>
              <Field label="付款方式">{c.payment}</Field>
              <Field label="交付要求">{c.delivery}</Field>
              <Field label="违约责任">{c.liability}</Field>
              <Field label="关联采购需求">{pr ? <Link to="/requests/$id" params={{ id: pr.id }} className="text-brand hover:underline">{pr.code}</Link> : "—"}</Field>
            </div>
          </Panel>
          <Panel title="合同正文（模拟文本）" extra={<span className="text-xs text-muted-foreground">点击右侧风险项可定位条款</span>}>
            {c.clauses.length === 0 ? <div className="text-sm text-muted-foreground">该合同未录入正文条款（历史演示数据）。</div> : (
              <div className="space-y-2">
                {c.clauses.map((t) => (
                  <div key={t.id} id={"cl-" + t.id} className={cn("rounded-md border p-3 transition-colors", active === t.id && "border-brand bg-accent")}>
                    <div className="text-sm font-semibold text-foreground">{t.title}</div>
                    {draft[t.id] === undefined ? (
                      <div className="mt-1 text-sm leading-6 text-muted-foreground">{t.text}</div>
                    ) : (
                      <div className="mt-1">
                        <Textarea rows={3} value={draft[t.id]} onChange={(e) => setDraft({ ...draft, [t.id]: e.target.value })} />
                        <div className="mt-1 flex gap-2">
                          <Button size="sm" onClick={() => { actions.updateClause(c.id, t.id, draft[t.id] ?? ""); delete draft[t.id]; setDraft({ ...draft }); toast.success("条款已更新"); }}>保存修改</Button>
                          <Button size="sm" variant="outline" onClick={() => { delete draft[t.id]; setDraft({ ...draft }); }}>取消</Button>
                        </div>
                      </div>
                    )}
                    {draft[t.id] === undefined && canManage && <Button variant="ghost" size="sm" className="mt-1 text-xs" onClick={() => setDraft({ ...draft, [t.id]: t.text })}>编辑条款</Button>}
                  </div>
                ))}
              </div>
            )}
          </Panel>
          <Panel title="合同附件" bodyClass="p-0">
            {c.attachments.length === 0 ? <div className="p-4 text-sm text-muted-foreground">暂无附件</div> : c.attachments.map((a) => (
              <div key={a} className="flex items-center justify-between border-b px-4 py-2 text-sm last:border-0">
                <span>{a}</span>
                <Button variant="outline" size="sm" onClick={() => toast.info("演示环境：合同文件访问需具备合同查看权限（模拟）")}>查看</Button>
              </div>
            ))}
          </Panel>
          <Panel title="审核记录">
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
            ) : <div className="text-sm text-muted-foreground">尚未提交审核。审核流程：合同提交 → AI 辅助审查 → 采购部门审核 → 法务审核 → 授权人员审批 → 完成审核。</div>}
          </Panel>
          <Panel title="操作日志" bodyClass="p-0">
            {c.logs.length === 0 ? <div className="p-4 text-sm text-muted-foreground">暂无操作记录</div> : c.logs.map((l, i) => (
              <div key={i} className="grid grid-cols-[130px_minmax(0,1fr)] gap-2 border-b px-4 py-2 text-sm last:border-0">
                <span className="text-xs text-muted-foreground">{l.at}</span><span>{l.user}：{l.action}</span>
              </div>
            ))}
          </Panel>
        </div>
        <div className="space-y-4">
          <Panel title="AI 合同审查结果" extra={<span className="rounded-sm border border-info/25 bg-info-soft px-1.5 py-0.5 text-[11px] text-info">能力模拟</span>}>
            {!c.reviewed ? (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">AI 将比对合同主体、金额与审批金额、付款条件、交付期限、验收标准、违约责任、有效期与附件完整性，并给出修改建议。识别结果须人工确认。</p>
                <Button size="sm" onClick={() => { actions.aiReviewContract(c.id); toast.success("AI 审查完成"); }} disabled={!canManage}>开始 AI 审查</Button>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="text-xs text-muted-foreground">共识别 {c.risks.length} 项风险，待确认 {c.risks.filter((r) => r.status === "待确认").length} 项。</div>
                {c.risks.map((r) => (
                  <div key={r.id} className="rounded-md border p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-foreground">{r.type}</span>
                      <span className="flex shrink-0 items-center gap-1"><RiskBadge level={r.level} /><StatusBadge status={r.status} /></span>
                    </div>
                    <div className="mt-1.5 rounded-sm bg-muted px-2 py-1 text-xs text-muted-foreground">原文：{r.quote || "（无对应条款）"}</div>
                    <div className="mt-1.5 text-xs text-foreground">风险原因：{r.reason}</div>
                    <div className="mt-1 text-xs text-brand">修改建议：{r.suggestion}</div>
                    <div className="mt-2 flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => locate(r.clauseId)}>定位条款</Button>
                      {r.status === "待确认" && (
                        <>
                          <Button variant="outline" size="sm" onClick={() => { actions.setRiskStatus(c.id, r.id, "已确认"); toast.success("已确认该风险"); }}>人工确认</Button>
                          <Button variant="outline" size="sm" onClick={() => { actions.setRiskStatus(c.id, r.id, "已忽略"); toast.success("已忽略该风险（已留痕）"); }}>忽略</Button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
                {c.risks.length === 0 && <div className="text-sm text-muted-foreground">未发现风险项。</div>}
              </div>
            )}
          </Panel>
          <Panel title="合规提示">
            <ul className="space-y-1.5 text-xs leading-6 text-muted-foreground">
              <li>· AI 仅识别与提示，不代替审批结论。</li>
              <li>· 审批权限由系统角色控制，普通用户不可执行高权限审批。</li>
              <li>· 合同文件访问受权限控制，重要操作全程留痕。</li>
            </ul>
          </Panel>
        </div>
      </div>
    </div>
  );
}
