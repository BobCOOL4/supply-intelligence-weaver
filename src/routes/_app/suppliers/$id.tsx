import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useDB, currentUser, actions } from "@/lib/demo/store";
import { can, mask, roleLabel } from "@/lib/demo/roles";
import { fmtMoney } from "@/lib/demo/calc";
import { pageHead } from "@/lib/demo/head";
import { PageHeader, Panel, Field, StatusBadge, RiskBadge, Empty, Confirm } from "@/components/biz/common";
import { SupplierForm } from "@/components/biz/supplier-form";

export const Route = createFileRoute("/_app/suppliers/$id")({
  head: () => pageHead("供应商详情", "供应商基本资料、资质材料、合作记录与风险记录。"),
  component: SupplierDetail,
});

function SupplierDetail() {
  const { id } = Route.useParams();
  const db = useDB();
  const user = currentUser(db);
  const s = db.suppliers.find((x) => x.id === id);
  const [edit, setEdit] = useState(false);
  if (!s) return <Empty text="未找到该供应商" />;
  const admission = db.approvals.filter((a) => a.bizId === s.id && a.type === "供应商准入审批").sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  const canEdit = can(user?.role, "supplier.edit");

  return (
    <div>
      <PageHeader title={s.name} desc={`${s.region}（${s.city}） · 统一社会信用代码 ${s.creditCode}`}
        actions={<>
          <Button variant="outline" asChild><Link to="/suppliers">返回列表</Link></Button>
          {canEdit && <Button variant="outline" onClick={() => setEdit(true)}>修改信息</Button>}
          {s.coopStatus === "待准入" && <Confirm title="发起准入审批？" desc="将重新提交供应商准入审批流程。" onConfirm={() => { actions.saveSupplier(s, false); toast.success("已重新提交准入审批（模拟）"); }}
            trigger={<Button>发起准入审批</Button>} />}
        </>} />
      <div className="mb-3 flex flex-wrap gap-2">
        <StatusBadge status={s.qualStatus} />
        <StatusBadge status={s.coopStatus} />
        <StatusBadge status={s.perf} />
        <RiskBadge level={s.risk} />
        <span className="text-sm text-muted-foreground">综合评价 {s.rating.toFixed(1)} / 5.0 · 历史合作 {s.coopCount} 次</span>
      </div>
      <Tabs defaultValue="base">
        <TabsList>
          <TabsTrigger value="base">基本资料</TabsTrigger>
          <TabsTrigger value="qual">资质材料</TabsTrigger>
          <TabsTrigger value="coop">合作记录</TabsTrigger>
          <TabsTrigger value="risk">风险记录</TabsTrigger>
        </TabsList>
        <TabsContent value="base" className="mt-3">
          <Panel title="基本资料">
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="企业名称">{s.name}</Field>
              <Field label="企业类型">{s.type}</Field>
              <Field label="企业规模">{s.scale}</Field>
              <Field label="注册地区">{s.region} · {s.city}</Field>
              <Field label="联系人">{s.contact}</Field>
              <Field label="联系方式">{mask(s.phone, user?.role)}</Field>
              <div className="sm:col-span-3"><Field label="企业简介">{s.intro}</Field></div>
              <div className="sm:col-span-3"><Field label="经营范围">{s.scope}</Field></div>
              <div className="sm:col-span-3"><Field label="交付能力">{s.capacity}</Field></div>
            </div>
            {!can(user?.role, "sensitive.view") && <p className="mt-3 text-xs text-muted-foreground">敏感字段脱敏：联系方式按最小权限原则隐藏，当前角色「{roleLabel(user?.role ?? "viewer")}」。</p>}
          </Panel>
          {admission && (
            <Panel title="准入审批" className="mt-4">
              <div className="text-sm">{admission.code} · 状态 <StatusBadge status={admission.status} /> · 当前节点 {admission.nodes[admission.current]?.name ?? "已完成"}</div>
              <Button variant="outline" size="sm" className="mt-2" asChild><Link to="/approvals">前往审批中心</Link></Button>
            </Panel>
          )}
        </TabsContent>
        <TabsContent value="qual" className="mt-3">
          <Panel title="资质材料">
            {s.quals.length === 0 ? <Empty text="暂无资质材料" /> : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead><tr>{["资质名称", "证书编号", "有效期至", "状态", "操作"].map((h) => <th key={h} className="whitespace-nowrap border-b bg-muted px-3 py-2 text-left text-xs font-medium text-muted-foreground">{h}</th>)}</tr></thead>
                  <tbody>
                    {s.quals.map((q) => (
                      <tr key={q.name} className="hover:bg-muted/60">
                        <td className="whitespace-nowrap border-b px-3 py-2.5 text-sm">{q.name}</td>
                        <td className="whitespace-nowrap border-b px-3 py-2.5 text-sm text-muted-foreground">{q.certNo}</td>
                        <td className="whitespace-nowrap border-b px-3 py-2.5 text-sm">{q.validUntil}</td>
                        <td className="whitespace-nowrap border-b px-3 py-2.5"><StatusBadge status={q.status} /></td>
                        <td className="whitespace-nowrap border-b px-3 py-2.5"><Button variant="outline" size="sm" onClick={() => toast.info("演示环境：资质文件预览已模拟")}>查看</Button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {canEdit && <Button variant="outline" size="sm" className="mt-3" onClick={() => toast.info("演示环境：上传资质文件已模拟")}>上传资质材料（模拟）</Button>}
          </Panel>
        </TabsContent>
        <TabsContent value="coop" className="mt-3">
          <Panel title="历史采购项目与履约记录">
            {s.history.length === 0 ? <Empty text="暂无历史合作记录" /> : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead><tr>{["项目", "物资", "规格", "合作金额", "成交单价", "日期", "交付评价", "履约说明"].map((h) => <th key={h} className="whitespace-nowrap border-b bg-muted px-3 py-2 text-left text-xs font-medium text-muted-foreground">{h}</th>)}</tr></thead>
                  <tbody>
                    {s.history.map((h, i) => (
                      <tr key={i} className="hover:bg-muted/60">
                        <td className="whitespace-nowrap border-b px-3 py-2.5 text-sm">{h.project}</td>
                        <td className="whitespace-nowrap border-b px-3 py-2.5 text-sm">{h.material}</td>
                        <td className="whitespace-nowrap border-b px-3 py-2.5 text-sm">{h.spec}</td>
                        <td className="whitespace-nowrap border-b px-3 py-2.5 text-sm">{fmtMoney(h.amount)}</td>
                        <td className="whitespace-nowrap border-b px-3 py-2.5 text-sm">{fmtMoney(h.unitPrice)}</td>
                        <td className="whitespace-nowrap border-b px-3 py-2.5 text-sm text-muted-foreground">{h.date}</td>
                        <td className="whitespace-nowrap border-b px-3 py-2.5 text-sm">{h.rating.toFixed(1)}</td>
                        <td className="whitespace-nowrap border-b px-3 py-2.5 text-sm text-muted-foreground">{h.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </TabsContent>
        <TabsContent value="risk" className="mt-3">
          <Panel title="风险记录">
            {s.risks.length === 0 ? <div className="text-sm text-muted-foreground">暂无风险记录。资质有效期、经营异常、合同履约异常与质量问题将在此提示。</div> : (
              <ul className="space-y-2">
                {s.risks.map((r) => <li key={r} className="rounded-md border border-destructive/25 bg-danger-soft px-3 py-2 text-sm text-destructive">{r}</li>)}
              </ul>
            )}
            {db.risks.filter((r) => r.target === s.name).map((r) => (
              <div key={r.id} className="mt-2 rounded-md border px-3 py-2 text-sm"><RiskBadge level={r.level} /> <span className="ml-2">{r.type}：{r.desc}（{r.at}）</span></div>
            ))}
          </Panel>
        </TabsContent>
      </Tabs>
      {edit && <SupplierForm data={s} isNew={false} onClose={() => setEdit(false)} />}
    </div>
  );
}
