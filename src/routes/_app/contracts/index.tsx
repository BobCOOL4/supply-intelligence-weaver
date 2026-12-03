import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Plus, Search, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useDB, currentUser, actions } from "@/lib/demo/store";
import { can, roleLabel } from "@/lib/demo/roles";
import { fmtMoney } from "@/lib/demo/calc";
import { pageHead } from "@/lib/demo/head";
import { PageHeader, Panel, StatusBadge, RiskBadge, DataTable, tdCls, Pager, usePaged, Select, inputCls, Empty } from "@/components/biz/common";

export const Route = createFileRoute("/_app/contracts/")({
  head: () => pageHead("合同与风险管理", "合同台账、AI 辅助审查与多级审核流程。"),
  component: Contracts,
});

function Contracts() {
  const db = useDB();
  const user = currentUser(db);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [risk, setRisk] = useState("");
  const rows = useMemo(() => db.contracts.filter((c) =>
    (!q || (c.code + c.name + (db.suppliers.find((s) => s.id === c.supplierId)?.name ?? "")).includes(q)) &&
    (!status || c.status === status) && (!risk || c.risk === risk)
  ), [db.contracts, db.suppliers, q, status, risk]);
  const paged = usePaged(rows);

  return (
    <div>
      <PageHeader title="合同与风险管理" desc="合同台账、AI 辅助风险审查、法务审核与授权审批。"
        actions={can(user?.role, "contract.manage") ? <Button variant="outline" onClick={() => toast.info("演示环境：请从已定标询价单生成合同，或上传合同文件（模拟）")}><Upload /> 上传合同（模拟）</Button> : null} />
      <Panel bodyClass="p-0">
        <div className="grid gap-2 border-b p-3 md:grid-cols-4">
          <div className="relative md:col-span-2">
            <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜索合同编号 / 名称 / 供应商" className={inputCls + " pl-8"} aria-label="搜索合同" />
          </div>
          <Select value={status} onChange={setStatus} options={["草稿", "审核中", "执行中", "已驳回", "已完成"]} placeholder="全部状态" aria-label="状态筛选" />
          <Select value={risk} onChange={setRisk} options={["低", "中", "高", "未审查"]} placeholder="全部风险等级" aria-label="风险筛选" />
        </div>
        <DataTable head={["合同编号", "合同名称", "合作供应商", "关联采购项目", "合同金额", "签订日期", "合同有效期", "当前状态", "风险等级", "操作"]} empty={rows.length === 0}>
          {paged.rows.map((c) => (
            <tr key={c.id} className="hover:bg-muted/60">
              <td className={tdCls}><Link to="/contracts/$id" params={{ id: c.id }} className="font-medium text-brand hover:underline">{c.code}</Link></td>
              <td className={tdCls + " max-w-[220px] truncate"}>{c.name}</td>
              <td className={tdCls}>{db.suppliers.find((s) => s.id === c.supplierId)?.name}</td>
              <td className={tdCls + " max-w-[160px] truncate"}>{db.projects.find((p) => p.id === c.projectId)?.name}</td>
              <td className={tdCls}>{fmtMoney(c.amount)}</td>
              <td className={tdCls}>{c.signDate}</td>
              <td className={tdCls}>{c.validUntil || "未约定"}</td>
              <td className={tdCls}><StatusBadge status={c.status} /></td>
              <td className={tdCls}><RiskBadge level={c.risk} /></td>
              <td className={tdCls}>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" asChild><Link to="/contracts/$id" params={{ id: c.id }}>详情</Link></Button>
                  {c.status === "草稿" && can(user?.role, "contract.manage") && <Button variant="outline" size="sm" onClick={() => { actions.aiReviewContract(c.id); toast.success("AI 审查完成"); }}>发起审核</Button>}
                </div>
              </td>
            </tr>
          ))}
        </DataTable>
        {rows.length === 0 && <Empty text="没有符合条件的合同" />}
        <Pager {...paged} />
      </Panel>
      <p className="mt-2 text-xs text-muted-foreground">当前角色「{roleLabel(user?.role ?? "viewer")}」。合同须经采购部门审核、法务审核与授权人员审批后方可执行。</p>
    </div>
  );
}
