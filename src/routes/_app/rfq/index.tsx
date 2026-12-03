import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useDB, currentUser, actions } from "@/lib/demo/store";
import { can, roleLabel } from "@/lib/demo/roles";
import { pageHead } from "@/lib/demo/head";
import { PageHeader, Panel, StatusBadge, DataTable, tdCls, Pager, usePaged, Select, inputCls, Empty, Confirm } from "@/components/biz/common";

export const Route = createFileRoute("/_app/rfq/")({
  head: () => pageHead("智能询价比价", "询价单管理、供应商报价、同口径比价与 AI 分析。"),
  component: RFQList,
});

function RFQList() {
  const db = useDB();
  const user = currentUser(db);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const rows = useMemo(() => db.rfqs.filter((r) =>
    (!q || (r.code + (db.requests.find((p) => p.id === r.prId)?.title ?? "")).includes(q)) && (!status || r.status === status)
  ), [db.rfqs, db.requests, q, status]);
  const paged = usePaged(rows);

  return (
    <div>
      <PageHeader title="智能询价与比价中心" desc="采购需求 → 创建询价 → 邀请供应商 → 报价 → 结构化 → 同口径比价 → AI 分析 → 人工审核 → 采购建议。"
        actions={can(user?.role, "rfq.manage") ? <Button asChild><Link to="/rfq/new"><Plus /> 创建询价</Link></Button> : <span className="text-xs text-muted-foreground">当前角色无创建权限</span>} />
      <Panel bodyClass="p-0">
        <div className="grid gap-2 border-b p-3 md:grid-cols-3">
          <div className="relative md:col-span-2">
            <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜索询价单编号 / 采购需求" className={inputCls + " pl-8"} aria-label="搜索询价单" />
          </div>
          <Select value={status} onChange={setStatus} options={["草稿", "报价中", "比价中", "待确认", "已定标", "已结束"]} placeholder="全部状态" aria-label="状态筛选" />
        </div>
        <DataTable head={["询价单编号", "关联采购需求", "采购项目", "物资名称", "供应商数量", "询价截止时间", "已报价数量", "当前状态", "创建时间", "操作"]} empty={rows.length === 0}>
          {paged.rows.map((r) => {
            const pr = db.requests.find((p) => p.id === r.prId);
            return (
              <tr key={r.id} className="hover:bg-muted/60">
                <td className={tdCls}><Link to="/rfq/$id" params={{ id: r.id }} className="font-medium text-brand hover:underline">{r.code}</Link></td>
                <td className={tdCls + " max-w-[200px] truncate"}>{pr?.title ?? "—"}</td>
                <td className={tdCls}>{db.projects.find((p) => p.id === pr?.projectId)?.name}</td>
                <td className={tdCls}>{pr?.items[0]?.name}</td>
                <td className={tdCls}>{r.supplierIds.length}</td>
                <td className={tdCls}>{r.deadline}</td>
                <td className={tdCls}>{r.quotations.length}</td>
                <td className={tdCls}><StatusBadge status={r.status} /></td>
                <td className={tdCls + " text-muted-foreground"}>{r.createdAt}</td>
                <td className={tdCls}>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" asChild><Link to="/rfq/$id" params={{ id: r.id }}>查看详情</Link></Button>
                    {!r.invited && can(user?.role, "rfq.manage") && <Button variant="outline" size="sm" onClick={() => { actions.sendInvites(r.id); toast.success("询价邀请已发送（模拟）"); }}>发送询价邀请</Button>}
                    {r.invited && r.status === "报价中" && can(user?.role, "rfq.manage") && <Confirm title="结束询价？" desc="结束报价收集，进入比价阶段。已提交的报价仍可分析。" onConfirm={() => { actions.closeQuoting(r.id); toast.success("已结束询价"); }}
                      trigger={<Button variant="outline" size="sm">结束询价</Button>} />}
                  </div>
                </td>
              </tr>
            );
          })}
        </DataTable>
        {rows.length === 0 && <Empty text="暂无询价单" />}
        <Pager {...paged} />
      </Panel>
      <p className="mt-2 text-xs text-muted-foreground">当前角色「{roleLabel(user?.role ?? "viewer")}」。询价结果须由采购经理确认后生成采购建议。</p>
    </div>
  );
}
