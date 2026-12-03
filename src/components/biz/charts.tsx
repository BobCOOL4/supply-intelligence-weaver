import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, ComposedChart } from "recharts";

export const COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "var(--muted-foreground)"];
const axis = { fontSize: 11, fill: "var(--muted-foreground)" };
const tip = { contentStyle: { fontSize: 12, borderRadius: 4, border: "1px solid var(--border)" } };

export function SpendChart({ data, height = 240 }: { data: { month: string; amount: number; budget: number }[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={data.map((d) => ({ ...d, month: d.month.slice(5) + "月" }))} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
        <CartesianGrid stroke="var(--border)" vertical={false} />
        <XAxis dataKey="month" tick={axis} axisLine={false} tickLine={false} />
        <YAxis tick={axis} axisLine={false} tickLine={false} />
        <Tooltip {...tip} formatter={(v: number, n: string) => [`${v} 万元`, n]} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="amount" name="采购金额" fill="var(--chart-2)" barSize={22} radius={[2, 2, 0, 0]} />
        <Line dataKey="budget" name="预算" stroke="var(--chart-4)" strokeWidth={2} dot={false} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
export function DonutChart({ data, height = 240, unit = "", onClick }: { data: { name: string; value: number }[]; height?: number; unit?: string; onClick?: (name: string) => void }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" innerRadius="52%" outerRadius="78%" paddingAngle={1} onClick={(d: { name?: string }) => d.name && onClick?.(d.name)} className={onClick ? "cursor-pointer" : ""}>
          {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
        </Pie>
        <Tooltip {...tip} formatter={(v: number) => `${v}${unit}`} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}
export function HBarChart({ data, height = 240, unit = "", color = "var(--chart-1)", onClick }: { data: { name: string; value: number }[]; height?: number; unit?: string; color?: string; onClick?: (name: string) => void }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
        <CartesianGrid stroke="var(--border)" horizontal={false} />
        <XAxis type="number" tick={axis} axisLine={false} tickLine={false} />
        <YAxis type="category" dataKey="name" tick={axis} width={110} axisLine={false} tickLine={false} />
        <Tooltip {...tip} formatter={(v: number) => `${v}${unit}`} />
        <Bar dataKey="value" name="数值" fill={color} barSize={14} radius={[0, 2, 2, 0]} onClick={(d: { name?: string }) => d.name && onClick?.(d.name)} className={onClick ? "cursor-pointer" : ""} />
      </BarChart>
    </ResponsiveContainer>
  );
}
export function TrendChart({ data, lines, height = 240 }: { data: Record<string, string | number>[]; lines: { key: string; name: string }[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
        <CartesianGrid stroke="var(--border)" vertical={false} />
        <XAxis dataKey="x" tick={axis} axisLine={false} tickLine={false} />
        <YAxis tick={axis} axisLine={false} tickLine={false} domain={["auto", "auto"]} />
        <Tooltip {...tip} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        {lines.map((l, i) => <Line key={l.key} dataKey={l.key} name={l.name} stroke={COLORS[i % COLORS.length]} strokeWidth={2} dot={{ r: 2 }} />)}
      </LineChart>
    </ResponsiveContainer>
  );
}
export function Spark({ values }: { values: number[] }) {
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const pts = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * 60},${20 - ((v - min) / (max - min || 1)) * 18}`).join(" ");
  return <svg width="60" height="22" aria-hidden><polyline points={pts} fill="none" stroke="var(--chart-2)" strokeWidth="1.5" /></svg>;
}
