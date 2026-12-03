import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDB, currentUser } from "@/lib/demo/store";
import { can, mask, roleLabel } from "@/lib/demo/roles";
import { pageHead } from "@/lib/demo/head";
import type { Supplier } from "@/lib/demo/types";
import { PageHeader, Panel, StatusBadge, RiskBadge, DataTable, tdCls, Pager, usePaged, Select, inputCls, Empty } from "@/components/biz/common";
import { SupplierForm } from "@/components/biz/supplier-form";

export const Route = createFileRoute("/_app/suppliers/")({
  head: () => pageHead("供应商管理", "供应商档案、资质、合作记录与风险等级管理。"),
  component: Suppliers,
});

const blank = (): Supplier => ({
  id: "", name: "", creditCode: "", type: "有限责任公司", categories: [], region: "西南", city: "", qualStatus: "有效", coopStatus: "待准入",
  rating: 4, coopCount: 0, perf: "良好", risk: "低", intro: "", contact: "", phone: "", scale: "", scope: "", capacity: "", quals: [], history: [], risks: [],
});

function Suppliers() {
  const db = useDB();
  const user = currentUser(db);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [region, setRegion] = useState("");
  const [qual, setQual] = useState("");
  const [coop, setCoop] = useState("");
  const [risk, setRisk] = useState("");
  const [form, setForm] = useState<{ open: boolean; data: Supplier; isNew: boolean } | null>(null);
  const rows = useMemo(() => db.suppliers.filter((s) =>
    (!q || (s.name + s.creditCode + s.city).includes(q)) &&
    (!cat || s.categories.includes(cat)) && (!region || s.region === region) && (!qual || s.qualStatus === qual) &&
    (!coop || s.coopStatus === coop) && (!risk || s.risk === risk)
  ), [db.suppliers, q, cat, region, qual, coop, risk]);
  const paged = usePaged(rows);
  const cats = [...new Set(db.suppliers.flatMap((s) => s.categories))];

  return (
    <div>
      <PageHeader title="供应商管理中心" desc="供应商档案、资质材料、合作记录与风险记录。"
        actions={can(user?.role, "supplier.edit") ? <Button onClick={() => setForm({ open: true, data: blank(), isNew: true })}><Plus /> 新增供应商</Button> : <span className="text-xs text-muted-foreground">当前角色无新增权限</span>} />
      <Panel bodyClass="p-0">
        <div className="grid gap-2 border-b p-3 md:grid-cols-6">
          <div className="relative md:col-span-2">
            <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜索供应商名称 / 信用代码" className={inputCls + " pl-8"} aria-label="搜索供应商" />
          </div>
          <Select value={cat} onChange={setCat} options={cats} placeholder="全部类别" aria-label="类别筛选" />
          <Select value={region} onChange={setRegion} options={["西南", "西北", "华东", "华北"]} placeholder="全部地区" aria-label="地区筛选" />
          <Select value={qual} onChange={setQual} options={["有效", "即将到期", "异常"]} placeholder="全部资质状态" aria-label="资质筛选" />
          <Select value={coop} onChange={setCoop} options={["合作中", "待准入", "暂停合作"]} placeholder="全部合作状态" aria-label="合作状态筛选" />
          <Select value={risk} onChange={setRisk} options={["低", "中", "高"]} placeholder="全部风险等级" aria-label="风险筛选" />
        </div>
        <DataTable head={["供应商名称", "统一社会信用代码", "企业类型", "主要经营类别", "注册区域", "资质状态", "合作状态", "综合评价", "合作次数", "履约状态", "风险等级", "操作"]} empty={rows.length === 0}>
          {paged.rows.map((s) => (
            <tr key={s.id} className="hover:bg-muted/60">
              <td className={tdCls + " max-w-[200px] truncate"}><Link to="/suppliers/$id" params={{ id: s.id }} className="font-medium text-brand hover:underline">{s.name}</Link></td>
              <td className={tdCls + " text-muted-foreground"}>{s.creditCode}</td>
              <td className={tdCls}>{s.type}</td>
              <td className={tdCls}>{s.categories.join("、")}</td>
              <td className={tdCls}>{s.region}（{s.city}）</td>
              <td className={tdCls}><StatusBadge status={s.qualStatus} /></td>
              <td className={tdCls}><StatusBadge status={s.coopStatus} /></td>
              <td className={tdCls}>{s.rating.toFixed(1)}</td>
              <td className={tdCls}>{s.coopCount}</td>
              <td className={tdCls}><StatusBadge status={s.perf} /></td>
              <td className={tdCls}><RiskBadge level={s.risk} /></td>
              <td className={tdCls}>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" asChild><Link to="/suppliers/$id" params={{ id: s.id }}>详情</Link></Button>
                  {can(user?.role, "supplier.edit") && <Button variant="outline" size="sm" onClick={() => setForm({ open: true, data: { ...s }, isNew: false })}>修改</Button>}
                </div>
              </td>
            </tr>
          ))}
        </DataTable>
        {rows.length === 0 && <Empty text="没有符合条件的供应商" />}
        <Pager {...paged} />
      </Panel>
      <p className="mt-2 text-xs text-muted-foreground">当前角色「{roleLabel(user?.role ?? "viewer")}」：敏感字段（联系方式）按最小权限原则{can(user?.role, "sensitive.view") ? "完整显示" : "已脱敏"}。</p>
      {form && <SupplierForm data={form.data} isNew={form.isNew} onClose={() => setForm(null)} />}
    </div>
  );
}
