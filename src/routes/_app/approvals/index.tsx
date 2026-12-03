import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useDB, currentUser, actions } from "@/lib/demo/store";
import { roleLabel } from "@/lib/demo/roles";
import { pageHead } from "@/lib/demo/head";
import type { Approval } from "@/lib/demo/types";
import { PageHeader, Panel, StatusBadge, Steps, DataTable, tdCls, Pager, usePaged, Empty, tabsCls } from "@/components/biz/common";
import { Tabs as RTabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/_app/approvals/")({
  head: () => pageHead("流程审批中心", "统一待办中心：采购需求、供应商准入、询价结果、合同与采购执行审批。"),
  component: Approvals,
});

const TABS = [
  { key: "todo", label: "我的待办" },
  { key: "mine", label: "我发起的流程" },
  { key: "done", label: "已处理流程" },
  { key: "rejected", label: "已驳回流程" },
  { key: "cc", label: "抄送我的流程" },
];

function Approvals() {
  const db = useDB();
  const user = currentUser(db);
  const [tab, setTab] = useState("todo");
  const [open, setOpen] = useState<Approval | null>(null);
  const [comment, setComment] = useState("");
  const rows = db.approvals.filter((a) => {
    if (!user) return false;
    if (tab === "todo") return a.status === "审批中" && a.nodes[a.current]?.role === user.role;
    if (tab === "mine") return a.applicantId === user.id;
    if (tab === "done") return a.nodes.some((n) => n.handler === user.name && n.status === "已通过");
    if (tab === "rejected") return a.status === "已驳回";
    return a.cc.includes(user.role);
  });
  const paged = usePaged(rows);
  const decide = (a: Approval, d: "通过" | "驳回" | "补充材料") => {
    actions.decide(a.id, d, comment);
    toast.success(`已${d}`);
    setComment("");
    setOpen(null);
  };

  return (
    <div>
      <PageHeader title="流程审批中心" desc="统一待办中心。审批权限由系统角色控制，只有当前节点的授权角色可执行审批操作。" />
      <RTabs value={tab} onValueChange={setTab} className={tabsCls}>
        <TabsList>
          {TABS.map((t) => <TabsTrigger key={t.key} value={t.key}>{t.label}{t.key === "todo" && rows.length > 0 ? `（${rows.length}）` : ""}</TabsTrigger>)}
        </TabsList>
        <TabsContent value={tab} className="mt-3">
          <Panel bodyClass="p-0">
            <DataTable head={["流程编号", "业务类型", "流程标题", "申请人", "申请时间", "当前节点", "当前处理人", "审批状态", "操作"]} empty={rows.length === 0}>
              {paged.rows.map((a) => {
                const node = a.nodes[a.current];
                const canAct = a.status === "审批中" && node?.role === user?.role;
                return (
                  <tr key={a.id} className="hover:bg-muted/60">
                    <td className={tdCls + " font-medium text-brand"}>{a.code}</td>
                    <td className={tdCls}>{a.type}</td>
                    <td className={tdCls + " max-w-[220px] truncate"}>{a.title}</td>
                    <td className={tdCls}>{a.applicant}</td>
                    <td className={tdCls + " text-muted-foreground"}>{a.createdAt}</td>
                    <td className={tdCls}>{node?.name ?? "已完成"}</td>
                    <td className={tdCls}>{node ? (node.role === "system" ? "系统" : roleLabel(node.role)) : "—"}</td>
                    <td className={tdCls}><StatusBadge status={a.status} /></td>
                    <td className={tdCls}>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={() => setOpen(a)}>查看详情</Button>
                        {canAct && <Button size="sm" onClick={() => decide(a, "通过")}>通过</Button>}
                        {canAct && <Button variant="outline" size="sm" className="text-destructive" onClick={() => decide(a, "驳回")}>驳回</Button>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </DataTable>
            {rows.length === 0 && <Empty text={tab === "todo" ? "当前角色没有待办审批" : "暂无流程"} />}
            <Pager {...paged} />
          </Panel>
        </TabsContent>
      </RTabs>
      <p className="mt-2 text-xs text-muted-foreground">提示：可在顶部「角色切换」中切换到当前节点的处理人角色，体验完整审批链路。所有审批操作均写入审计日志。</p>

      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader><DialogTitle>{open?.title}</DialogTitle><DialogDescription>{open?.code} · {open?.type} · 申请人 {open?.applicant} · {open?.createdAt}</DialogDescription></DialogHeader>
          {open && (
            <div className="space-y-3">
              <Steps steps={open.nodes} current={open.current} />
              <div className="rounded-md bg-muted p-3 text-sm">
                {open.nodes.map((n, i) => (
                  <div key={i} className="flex flex-wrap items-center gap-2 border-b py-1.5 last:border-0">
                    <span className="font-medium">{n.name}</span><StatusBadge status={n.status} />
                    {n.handler && <span className="text-xs text-muted-foreground">{n.handler} · {n.at}</span>}
                    {n.comment && <span className="text-xs text-muted-foreground">意见：{n.comment}</span>}
                  </div>
                ))}
              </div>
              {open.status === "审批中" && (
                <div>
                  <div className="text-xs text-muted-foreground">审批意见（驳回时必填）</div>
                  <Textarea rows={2} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="填写审批意见…" />
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button size="sm" disabled={open.nodes[open.current]?.role !== user?.role} onClick={() => decide(open, "通过")}>通过</Button>
                    <Button size="sm" variant="outline" disabled={open.nodes[open.current]?.role !== user?.role || !comment.trim()} onClick={() => decide(open, "驳回")}>驳回</Button>
                    <Button size="sm" variant="outline" disabled={open.nodes[open.current]?.role !== user?.role} onClick={() => decide(open, "补充材料")}>要求补充材料</Button>
                    {open.nodes[open.current]?.role !== user?.role && <span className="self-center text-xs text-warning">当前节点需由「{roleLabel(open.nodes[open.current]?.role ?? "system")}」处理</span>}
                  </div>
                </div>
              )}
              <div className="text-xs text-muted-foreground">关联业务：
                {open.type === "采购需求审批" && <Link to="/requests/$id" params={{ id: open.bizId }} className="text-brand hover:underline">查看采购需求</Link>}
                {open.type === "供应商准入审批" && <Link to="/suppliers/$id" params={{ id: open.bizId }} className="text-brand hover:underline">查看供应商</Link>}
                {open.type === "询价结果确认" && <Link to="/rfq/$id" params={{ id: open.bizId }} className="text-brand hover:underline">查看询价单</Link>}
                {open.type === "合同审核" && <Link to="/contracts/$id" params={{ id: open.bizId }} className="text-brand hover:underline">查看合同</Link>}
              </div>
            </div>
          )}
          <DialogFooter><Button variant="outline" onClick={() => setOpen(null)}>关闭</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
