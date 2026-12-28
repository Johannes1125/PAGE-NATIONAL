"use client";

import { useState } from "react";
import { ChevronDown, Clock3 } from "lucide-react";
import styles from "./ActivityHeatMap.module.css";

type Props = { data: number[][]; days: string[]; total: number };

const hours = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, "0"));
const format = new Intl.NumberFormat("en-PH").format;
const events = (count: number) => `${format(count)} ${count === 1 ? "event" : "events"}`;
const interval = (hour: number) => `${hours[hour]}:00–${hours[(hour + 1) % 24]}:00`;

export default function ActivityHeatMap({ data, days, total }: Props) {
  const [expanded, setExpanded] = useState(false);
  const dates = data.map((_, day) => days[day] ?? `Day ${day + 1}`);
  const active = data.flatMap((row, day) =>
    row.flatMap((count, hour) => count ? [{ day, hour, count }] : []),
  );
  const peak = Math.max(0, ...active.map(cell => cell.count));
  const busiest = active.filter(cell => cell.count === peak);
  const levels = Math.min(peak, 4);

  return (
    <div className={styles.chart}>
      <div className={styles.header}>
        <div>
          <h3>Activity by hour</h3>
          <p>{total ? events(total) : "No events recorded"} in 7 days · <span>Manila time (PHT)</span></p>
        </div>
        {peak > 0 && (
          <div className={styles.scale} aria-hidden="true">
            <span>0</span>
            {Array.from({ length: levels + 1 }, (_, index) => (
              <i key={index} data-level={Math.ceil(index * 4 / levels)} />
            ))}
            <span>{events(peak)}</span>
          </div>
        )}
      </div>
      {peak > 0 && <>
        <table className={styles.map}>
          <caption className="sr-only">Hourly event counts in Manila time (PHT). Dots indicate zero events.</caption>
          <thead>
            <tr>
              <th scope="col"><span className="sr-only">Date</span></th>
              {hours.map(hour => (
                <th scope="col" key={hour} aria-label={`${hour}:00`}>
                  <span>{hour}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((row, day) => (
              <tr key={day}>
                <th scope="row">{dates[day]}</th>
                {row.map((count, hour) => (
                  <td key={hour} title={`${dates[day]}, ${interval(hour)} · ${events(count)}`}>
                    <span data-level={Math.ceil(count * 4 / peak)} data-large={count >= 100}>
                      <span className={!count || count >= 1000 ? "sr-only" : undefined}>{format(count)}</span>
                    </span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <div className={styles.footer}>
          <div className={styles.peak}>
            <Clock3 size={16} aria-hidden />
            {busiest.length === 1 ? (
              <span>Busiest hour <strong>{dates[busiest[0].day]}, {interval(busiest[0].hour)}</strong> · {events(peak)}</span>
            ) : (
              <span><strong>{busiest.length} hours</strong> tied for busiest with {events(peak)} each</span>
            )}
          </div>
          <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            {expanded ? "Hide" : "View"} active hours <ChevronDown size={16} aria-hidden />
          </button>
        </div>
        {expanded && (
          <table className={styles.list}>
            <caption className="sr-only">Hours with recorded events in Manila time (PHT)</caption>
            <thead>
              <tr><th scope="col">Date</th><th scope="col">Hour (PHT)</th><th scope="col">Events</th></tr>
            </thead>
            <tbody>
              {active.map(({ day, hour, count }) => (
                <tr key={day * 24 + hour}>
                  <th scope="row">{dates[day]}</th><td>{interval(hour)}</td><td>{format(count)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </>}
    </div>
  );
}
