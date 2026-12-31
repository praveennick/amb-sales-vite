import { useEffect, useId, useRef, useState } from "react";
import { currency, displayDate, weekday } from "../../shared/format";
import SalesChart from "../../shared/ui/TimeSeriesChart";
import { comparisonScale } from "./analytics";

const colors = ["var(--juice)", "var(--bubble)", "var(--coffee)"];
const totalsFor = (entry) =>
  entry.data.reduce((sum, value) => sum + (value ?? 0), 0);
const countFor = (entry) => entry.data.filter((value) => value !== null).length;
const amount = (value) => (value === null ? "—" : currency(value));

export default function StoreTrend({
  dates,
  series,
  label,
  total,
  dateLabel,
  metricControls,
}) {
  const gradientId = useId();
  // A single reported day cannot form a line. Show all stores as bars first.
  const [view, setView] = useState(() =>
    dates.filter((_, index) =>
      series.some((entry) => entry.data[index] !== null),
    ).length > 1
      ? "trend"
      : "stores",
  );
  const [selectedDate, setSelectedDate] = useState(null);
  const container = useRef(null);
  const [width, setWidth] = useState(320);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.max(240, entry.contentRect.width)),
    );
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);
  const values = series.flatMap((entry) =>
    entry.data.filter((value) => value !== null),
  );
  const max = Math.max(0, ...values),
    min = Math.min(0, ...values);
  const span = max - min || 1;
  const left = 48,
    right = width - 12,
    top = 16,
    bottom = 168;
  const x = (index) =>
    dates.length === 1
      ? (left + right) / 2
      : left + ((right - left) * index) / (dates.length - 1);
  const y = (value) => bottom - ((value - min) / span) * (bottom - top);
  const selected = dates.indexOf(selectedDate);
  const ticks = [
    ...new Set([
      0,
      Math.floor((dates.length - 1) / 3),
      Math.floor(((dates.length - 1) * 2) / 3),
      dates.length - 1,
    ]),
  ].filter((i) => i >= 0);
  const comparison = comparisonScale(
    series.map((entry) => (countFor(entry) ? totalsFor(entry) : null)),
  );
  return (
    <div className="store-trend" ref={container}>
      <div className="studio-chart-header">
        <div>
          <h3>{label}</h3>
          <strong>{total}</strong>
        </div>
        <div className="studio-chart-actions">
          <span className="studio-chart-date">{dateLabel}</span>
          <div className="chart-mode" aria-label="Chart view">
            {[
              ["trend", "Daily trend"],
              ["stores", "By store"],
              ["bars", "Daily totals"],
            ].map(([id, text]) => (
              <button
                key={id}
                type="button"
                aria-pressed={view === id}
                onClick={() => {
                  setView(id);
                  setSelectedDate(null);
                }}
              >
                {text}
              </button>
            ))}
          </div>
        </div>
      </div>
      {metricControls}
      <div className="store-summaries">
        {series.map((entry, index) => (
          <div
            key={entry.name}
            className="store-summary"
            style={{ "--store-color": colors[index] }}
          >
            <span>
              <i />
              {entry.name}
            </span>
            <strong>
              {countFor(entry) ? currency(totalsFor(entry)) : "—"}
            </strong>
            <small>
              {countFor(entry)
                ? countFor(entry) + " of " + dates.length + " days"
                : "No submissions"}
            </small>
          </div>
        ))}
      </div>
      {view === "bars" ? (
        <SalesChart dates={dates} series={series} label={label} />
      ) : (
        <>
          {view === "stores" ? (
            <div className="store-comparison">
              {comparison.hasNegative && (
                <div className="comparison-axis">
                  <span>Negative</span>
                  <span>{comparison.hasPositive ? "Positive" : "Zero"}</span>
                </div>
              )}
              {series.map((entry, index) => (
                <div
                  key={entry.name}
                  style={{ "--store-color": colors[index] }}
                >
                  <div className="flex justify-between gap-2">
                    <span>{entry.name}</span>
                    <strong>
                      {countFor(entry) ? currency(totalsFor(entry)) : "—"}
                    </strong>
                  </div>
                  <div className="comparison-track" aria-hidden="true">
                    {comparison.hasNegative && (
                      <i
                        className="comparison-zero"
                        style={{ left: comparison.zero + "%" }}
                      />
                    )}
                    {countFor(entry) > 0 && (
                      <span
                        style={{
                          left: comparison.bars[index].left + "%",
                          width: comparison.bars[index].width + "%",
                        }}
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : values.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No sales submitted for this metric.
            </p>
          ) : (
            <svg
              className="trend-svg"
              viewBox={`0 0 ${width} 200`}
              role="group"
              aria-label={label + " daily trend by store"}
            >
              <defs>
                {colors.map((color, index) => (
                  <linearGradient
                    key={color}
                    id={gradientId + index}
                    x2="0"
                    y2="1"
                  >
                    <stop stopColor={color} stopOpacity=".19" />
                    <stop offset="100%" stopColor={color} stopOpacity="0" />
                  </linearGradient>
                ))}
              </defs>
              {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
                const val = min + tick * span,
                  pos = y(val);
                return (
                  <g key={tick}>
                    <line
                      x1={left}
                      x2={right}
                      y1={pos}
                      y2={pos}
                      stroke="var(--line)"
                    />
                    <text
                      x={left - 6}
                      y={pos + 4}
                      textAnchor="end"
                      fill="var(--muted)"
                      fontSize="10"
                    >
                      {Math.abs(val) >= 1000
                        ? (val / 1000).toFixed(1).replace(/\.0$/, "") + "k"
                        : Math.round(val)}
                    </text>
                  </g>
                );
              })}
              {series.map((entry, index) => {
                const segments = [];
                let segment = [];
                entry.data.forEach((value, day) => {
                  if (value === null) {
                    if (segment.length) segments.push(segment);
                    segment = [];
                  } else {
                    segment.push([x(day), y(value)]);
                  }
                });
                if (segment.length) segments.push(segment);
                return (
                  <g key={entry.name}>
                    {segments
                      .filter((points) => points.length > 1)
                      .map((points) => {
                        const path = points
                          .map(
                            ([px, py], day) => `${day ? "L" : "M"}${px},${py}`,
                          )
                          .join(" ");
                        const baseline = y(0);
                        const area = `${path} L${points.at(-1)[0]},${baseline} L${points[0][0]},${baseline} Z`;
                        return (
                          <g key={points[0][0]}>
                            <path
                              d={area}
                              fill={`url(#${gradientId + index})`}
                            />
                            <path
                              d={path}
                              fill="none"
                              stroke={colors[index]}
                              strokeWidth="2.5"
                              strokeLinejoin="round"
                            />
                          </g>
                        );
                      })}
                    {entry.data.map((value, i) =>
                      value === null ? null : (
                        <circle
                          key={i}
                          cx={x(i)}
                          cy={y(value)}
                          r={
                            (dates.length > 31 ? 1.7 : 3.5) +
                            (series.length - index - 1) * 1.5
                          }
                          fill="none"
                          stroke={colors[index]}
                          strokeWidth="1.8"
                        />
                      ),
                    )}
                  </g>
                );
              })}
              {ticks.map((i) => (
                <text
                  key={i}
                  x={x(i)}
                  y="189"
                  textAnchor={
                    i === 0
                      ? "start"
                      : i === dates.length - 1
                        ? "end"
                        : "middle"
                  }
                  fill="var(--muted)"
                  fontSize="10"
                >
                  {displayDate(dates[i]).slice(0, 5)}
                </text>
              ))}
              {selected >= 0 && (
                <line
                  x1={x(selected)}
                  x2={x(selected)}
                  y1={top}
                  y2={bottom}
                  stroke="var(--muted)"
                  strokeDasharray="4 3"
                />
              )}
              <rect
                x={left}
                y={top}
                width={right - left}
                height={bottom - top}
                fill="transparent"
                onPointerDown={(event) => {
                  const bounds =
                    event.currentTarget.ownerSVGElement.getBoundingClientRect();
                  const position =
                    ((event.clientX - bounds.left) / bounds.width) * width;
                  const index = Math.max(
                    0,
                    Math.min(
                      dates.length - 1,
                      Math.round(
                        ((position - left) / (right - left)) *
                          (dates.length - 1),
                      ),
                    ),
                  );
                  setSelectedDate(dates[index]);
                }}
              />
            </svg>
          )}
          {selected >= 0 && view === "trend" && (
            <div className="chart-point" role="status">
              <strong>
                {weekday(selectedDate)} {displayDate(selectedDate)}
              </strong>
              {series.map((entry, index) => (
                <span key={entry.name} style={{ color: colors[index] }}>
                  {entry.name}: <b>{amount(entry.data[selected])}</b>
                </span>
              ))}
            </div>
          )}
          <p className="chart-note">
            Missing submissions are not plotted.
            {view === "trend" ? " Tap the trend for daily values." : ""}
          </p>
          <details className="exact-values">
            <summary>View exact values</summary>
            <div className="max-h-72 overflow-auto">
              <table className="w-full text-left text-xs">
                <caption className="sr-only">{label} by date</caption>
                <thead>
                  <tr>
                    <th>Date</th>
                    {series.map((entry) => (
                      <th key={entry.name}>{entry.name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {dates.map((date, i) => (
                    <tr key={date}>
                      <th>
                        {weekday(date)} {displayDate(date)}
                      </th>
                      {series.map((entry) => (
                        <td key={entry.name}>{amount(entry.data[i])}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </div>
  );
}
