import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useDB, currentUser, actions } from "@/lib/demo/store";
import { can, roleLabel } from "@/lib/demo/roles";
import { prTotal, fmtMoney } from "@/lib/demo/calc";
import { pageHead } from "@/lib/demo/head";
import type { PRStatus } from "@/lib/demo/types";
import { PageHeader, Panel, StatusBadge, DataTable, tdCls, Pager, usePaged, Select, inputCls, Confirm, Empty } from "@/components/biz/common";

export const Route = createFileRoute("/_app/requests/")({
  head: () => pageHead("采购需求管理", "采购需求的创建、标准化、审批与状态跟踪。"),
  component: Requests,
});

const STATUSES: PRStatus[] = ["草稿", "审批中", "已批准", "询价中", "已定标", "已签合同", "已驳回"];

function Requests() {
  const db = useDB();
  const user = currentUser(db);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [project, setProject] = useState("");
  const [cat, setCat] = useState("");
  const [from, setFrom] = useState("");
  const rows = useMemo(() => db.requests.filter((r) =>
    (!q || (r.title + r.code + r.items.map((i) => i.name).join()).includes(q)) &&
    (!status || r.status === status) &&
    (!project || r.projectId === project) &&
    (!cat || r.category === cat) &&
    (!from || r.createdAt.slice(0, 10) >= from)
  ), [db.requests, q, status, project, cat, from]);
  const paged = usePaged(rows);

  return (
    <div>
      <PageHeader title="采购需求管理" desc="采购业务的起点：需求编制、AI 标准化、审批与状态流转。"
        actions={can(user?.role, "pr.create") ? <Button asChild><Link to="/requests/new"><Plus /> 新增采购需求</Link></Button> : <span className="text-xs text-muted-foreground">当前角色无新增权限</span>} />
      <Panel bodyClass="p-0">
        <div className="grid gap-2 border-b p-3 md:grid-cols-5">
          <div className="relative md:col-span-2">
            <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜索需求编号 / 名称 / 物资" className={inputCls + " pl-8"} aria-label="搜索采购需求" />
          </div>
          <Select value={status} onChange={setStatus} options={STATUSES} placeholder="全部状态" aria-label="状态筛选" />
          <Select value={project} onChange={setProject} options={db.projects.map((p) => ({ value: p.id, label: p.name }))} placeholder="全部项目" aria-label="项目筛选" />
          <Select value={cat} onChange={setCat} options={[...new Set(db.requests.map((r) => r.category))]} placeholder="全部物资分类" aria-label="分类筛选" />
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={inputCls} aria-label="提交日期起" />
        </div>
        <DataTable head={["需求编号", "采购项目", "物资类别", "物资名称", "采购数量", "预算金额", "需求部门", "申请人", "提交时间", "当前状态", "操作"]} empty={rows.length === 0}>
          {paged.rows.map((r) => {
            const item = r.items[0];
            return (
              <tr key={r.id} className="hover:bg-muted/60">
                <td className={tdCls}><Link to="/requests/$id" params={{ id: r.id }} className="font-medium text-brand hover:underline">{r.code}</Link></td>
                <td className={tdCls + " max-w-[180px] truncate"}>{db.projects.find((p) => p.id === r.projectId)?.name}</td>
                <td className={tdCls}>{r.category}</td>
                <td className={tdCls}>{item?.name} {item?.spec}</td>
                <td className={tdCls}>{item?.qty} {item?.unit}</td>
                <td className={tdCls}>{fmtMoney(prTotal(r.items))}</td>
                <td className={tdCls}>{r.dept}</td>
                <td className={tdCls}>{r.applicant}</td>
                <td className={tdCls + " text-muted-foreground"}>{r.createdAt}</td>
                <td className={tdCls}><StatusBadge status={r.status} /></td>
                <td className={tdCls}>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" asChild><Link to="/requests/$id" params={{ id: r.id }}>详情</Link></Button>
                    {(r.status === "草稿" || r.status === "已驳回") && can(user?.role, "pr.create") && <Button variant="outline" size="sm" asChild><Link to="/requests/new" search={{ id: r.id }}>编辑</Link></Button>}
                    {(r.status === "草稿" || r.status === "已驳回") && can(user?.role, "pr.create") && (
                      <Button variant="outline" size="sm" onClick={() => { actions.submitPR(r.id); toast.success("已提交审批"); }}>提交审批</Button>
                    )}
                    {r.status === "审批中" && <Confirm title="撤回审批？" desc="撤回后需求回到草稿状态，可修改后重新提交。" onConfirm={() => { actions.withdrawPR(r.id); toast.success("已撤回"); }}
                      trigger={<Button variant="outline" size="sm">撤回</Button>} />}
                    {r.status === "草稿" && <Confirm title="删除采购需求？" desc="删除后不可恢复。" danger onConfirm={() => { actions.deletePR(r.id); toast.success("已删除"); }}
                      trigger={<Button variant="outline" size="sm" className="text-destructive">删除</Button>} />}
                  </div>
                </td>
              </tr>
            );
          })}
        </DataTable>
        {rows.length === 0 && <Empty text="没有符合条件的采购需求" />}
        <Pager {...paged} />
      </Panel>
      <p className="mt-2 text-xs text-muted-foreground">说明：审批权限由系统角色控制，当前角色「{roleLabel(user?.role ?? "viewer")}」的可操作范围以按钮显示为准。</p>
    </div>
  );
}
