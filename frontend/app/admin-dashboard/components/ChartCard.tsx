"use client";

import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { integerTicks } from "./chart-scale";
import styles from "./ChartCard.module.css";

type Props = {
  title: string;
  unit: string;
  period: string;
  data: { label: string; value: number }[];
  bars?: boolean;
};

const tick = { fontSize: 14, fill: "#405670" };
const shortLabel = (label: string | number) => String(label).replace(/ \d{4}$/, "");

export default function ChartCard({ title, unit, period, data, bars }: Props) {
  const ticks = integerTicks(Math.max(0, ...data.map(point => point.value)));
  const total = data.reduce((sum, point) => sum + point.value, 0);
  return (
    <section className={styles.container}>
      <h3>{title}</h3>
      <p>{total.toLocaleString()} {total === 1 ? (bars ? "post created (all statuses)" : "new account") : unit} · {period} (PHT)</p>
      {!data.length ? <p>No data for this period.</p> : <>
        {total === 0 ? <p className={styles.empty}>
          {bars ? "No posts with a creation date in this period." : "No accounts with a registration date in this period."}
        </p> : <div aria-hidden="true">
          <ResponsiveContainer width="100%" height={225}>
            <ComposedChart data={data} accessibilityLayer={false} margin={{ top: 12, right: 14, bottom: 6 }}>
              <CartesianGrid vertical={false} stroke="#cedae6" />
              <XAxis dataKey="label" scale="band" tick={tick} tickFormatter={shortLabel}
                tickLine={false} minTickGap={6} interval="preserveStartEnd" />
              <YAxis ticks={ticks} domain={[0, ticks[ticks.length - 1]]} allowDecimals={false}
                tick={tick} axisLine={false} tickLine={false} width="auto" />
              <Tooltip isAnimationActive={false} />
              {bars ? <Bar dataKey="value" name={unit} fill="#1e538e" maxBarSize={44}
                radius={[4, 4, 0, 0]} isAnimationActive={false} />
                : <Line dataKey="value" name={unit} stroke="#1e538e" strokeWidth={3}
                  dot={{ r: 4 }} isAnimationActive={false} />}
            </ComposedChart>
          </ResponsiveContainer>
        </div>}
        <details>
          <summary>View {title.toLowerCase()} data</summary>
          <table>
            <caption>{title} · {period} (PHT)</caption>
            <thead><tr><th scope="col">Period</th><th scope="col">{unit}</th></tr></thead>
            <tbody>{data.map(point => <tr key={point.label}>
              <th scope="row">{point.label}</th><td>{point.value.toLocaleString()}</td>
            </tr>)}</tbody>
          </table>
        </details>
      </>}
    </section>
  );
}
