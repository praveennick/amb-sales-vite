import DateField from "../components/common/DateField";
import {
  FaChartLine,
  FaCalendarDay,
  FaChartBar,
  FaStore,
  FaFileDownload,
  FaSyncAlt,
  FaCashRegister,
  FaMoneyBillWave,
  FaMobileAlt,
  FaCreditCard,
  FaHandHoldingUsd,
  FaBalanceScale,
  FaExclamationCircle,
} from "react-icons/fa";
import { useEffect, useMemo, useState } from "react";
import { shops } from "../lib/shops";
import {
  currency,
  dateRange,
  localDate,
  presetRange,
  submissionStatusDate,
} from "../lib/format";
import { readSales } from "../services/reports";
import StoreTrend from "../components/charts/StoreTrend";
import { buildStoreSeries } from "../lib/analytics";
import LoadingSpinner from "../components/common/LoadingSpinner/LoadingSpinner";
import ToastHandler from "../components/common/ToastHandler";
const metrics = [
  ["totalSale", "Total sales", FaChartLine],
  ["posSale", "POS sales", FaCashRegister],
  ["cash", "Cash sales", FaMoneyBillWave],
  ["upi", "UPI sales", FaMobileAlt],
  ["card", "Card sales", FaCreditCard],
  ["cashGiven", "Cash given", FaHandHoldingUsd],
  ["remaining", "Difference from POS", FaBalanceScale],
];
export default function Dashboard() {
  const [metric, setMetric] = useState("totalSale");
  const [clock, setClock] = useState(() => new Date());
  const statusDate = submissionStatusDate(clock);
  const [range, setRange] = useState(() => presetRange("week"));
  const [preset, setPreset] = useState("week"),
    [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const [revision, setRevision] = useState(0),
    [exporting, setExporting] = useState(false);
  const dates = useMemo(() => dateRange(range.start, range.end), [range]);
  const valid = dates.length > 0 && dates.length <= 366;
  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!valid) return;
    let cancelled = false;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError("");
      const yesterday = new Date(),
        before = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      before.setDate(before.getDate() - 2);
      try {
        const next = await readSales(
          [...dates, statusDate, localDate(yesterday), localDate(before)],
          controller.signal,
        );
        if (!cancelled) setRecords(next);
      } catch {
        if (!cancelled)
          setError(
            "Could not load the report. Check your connection and try again.",
          );
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 200);
    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(timer);
    };
  }, [dates, valid, revision, statusDate]);
  const data = useMemo(
    () =>
      records.filter(
        (record) =>
          record.isoDate >= range.start && record.isoDate <= range.end,
      ),
    [records, range],
  );
  const total = data.reduce(
    (sum, record) => sum + (Number(record.totalSale) || 0),
    0,
  );
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const before = new Date();
  before.setDate(before.getDate() - 2);
  const yesterdayData = records.filter(
    (record) => record.isoDate === localDate(yesterday),
  );
  const statusData = records.filter((record) => record.isoDate === statusDate);
  const missingForStatus = shops.filter(
    (shop) => !statusData.some((record) => record.shopName === shop.name),
  );
  const yesterdayTotal = yesterdayData.reduce(
    (sum, record) => sum + (Number(record.totalSale) || 0),
    0,
  );
  const previousTotal = records
    .filter((record) => record.isoDate === localDate(before))
    .reduce((sum, record) => sum + (Number(record.totalSale) || 0), 0);
  const chartSeries = useMemo(
    () => buildStoreSeries(data, dates, shops, metric),
    [data, dates, metric],
  );
  const metricTitle = metrics.find(([key]) => key === metric)[1];
  const metricValues = chartSeries.flatMap((entry) =>
    entry.data.filter((value) => value !== null),
  );
  async function download() {
    if (exporting) return;
    setExporting(true);
    try {
      const { exportSales } = await import("../services/exportSales");
      await exportSales(data, range);
    } catch {
      ToastHandler.error("Could not export the report. Please try again.");
    } finally {
      setExporting(false);
    }
  }
  return (
    <div className="space-y-6">
      <div className="page-hero flex flex-wrap items-end justify-between gap-4">
        <div className="hero-orb" />
        <div>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            Sales overview
          </h2>
          <p className="mt-2 text-sm text-indigo-200">
            Track performance across all three stores.
          </p>
        </div>
        <button
          className="btn-secondary"
          disabled={
            loading || !valid || !data.length || Boolean(error) || exporting
          }
          onClick={download}
        >
          <FaFileDownload aria-hidden="true" />
          {exporting ? "Preparing…" : "Export Excel"}
        </button>
      </div>
      <section className="panel flex flex-wrap items-end gap-4">
        <div className="w-full sm:w-48">
          <label htmlFor="report-period" className="field-label">
            Report period
          </label>
          <select
            id="report-period"
            className="field"
            value={preset}
            onChange={(event) => {
              setPreset(event.target.value);
              if (event.target.value !== "custom") {
                setLoading(true);
                setRange(presetRange(event.target.value));
              }
            }}
          >
            <option value="today">Today</option>
            <option value="yesterday">Yesterday</option>
            <option value="week">Last 7 days</option>
            <option value="last-30-days">Last 30 days</option>
            <option value="last-90-days">Last 90 days</option>
            <option value="month">This month</option>
            <option value="last-month">Last month</option>
            <option value="year">This year</option>
            <option value="custom">Custom dates</option>
          </select>
        </div>
        {["start", "end"].map((key) => (
          <div className="w-[calc(50%-0.5rem)] min-w-0 sm:w-44" key={key}>
            <label htmlFor={key} className="field-label">
              {key === "start" ? "From" : "To"}
            </label>
            <DateField
              id={key}
              className="min-w-0"
              value={range[key]}
              onChange={(event) => {
                setPreset("custom");
                setLoading(true);
                setRange((previous) => ({
                  ...previous,
                  [key]: event.target.value,
                }));
              }}
            />
          </div>
        ))}
        <button
          className="btn-secondary"
          disabled={loading || !valid}
          onClick={() => setRevision((value) => value + 1)}
        >
          <FaSyncAlt aria-hidden="true" /> Refresh
        </button>
      </section>
      {!loading && !error && (
        <section
          className={`panel flex items-start gap-3 ${missingForStatus.length ? "border-amber-200 bg-amber-50" : "border-emerald-200 bg-emerald-50"}`}
        >
          <FaExclamationCircle
            className={
              missingForStatus.length
                ? "mt-0.5 shrink-0 text-amber-600"
                : "mt-0.5 shrink-0 text-emerald-600"
            }
            aria-hidden="true"
          />
          <div>
            <h3 className="font-semibold">Yesterday’s submission status</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Business day closes at 12:00 AM IST.
            </p>
            <p className="mt-1 text-sm text-slate-600">
              {missingForStatus.length
                ? `Waiting for ${missingForStatus.map((shop) => shop.name).join(", ")}.`
                : "All stores have submitted sales for yesterday."}
            </p>
          </div>
        </section>
      )}
      {!valid ? (
        <p role="alert" className="panel text-amber-800">
          Choose a valid date range of up to 366 days.
        </p>
      ) : error ? (
        <div role="alert" className="panel space-y-3">
          <p className="text-red-700">{error}</p>
          <button
            className="btn-secondary"
            onClick={() => setRevision((value) => value + 1)}
          >
            Try again
          </button>
        </div>
      ) : loading ? (
        <LoadingSpinner />
      ) : (
        <>
          <div className="dashboard-kpis grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              [
                "Selected period",
                currency(total),
                data.length + " sales records",
              ],
              [
                "Yesterday",
                currency(yesterdayTotal),
                previousTotal
                  ? (
                      ((yesterdayTotal - previousTotal) / previousTotal) *
                      100
                    ).toFixed(1) + "% vs previous day"
                  : "No previous-day baseline",
              ],
              [
                "Daily average",
                currency(total / dates.length),
                "Across " + dates.length + " calendar days",
              ],
              [
                "Stores reporting",
                new Set(data.map((record) => record.shopName)).size +
                  " / " +
                  shops.length,
                "In the selected period",
              ],
            ].map(([label, value, hint], index) => {
              const Icon = [FaChartLine, FaCalendarDay, FaChartBar, FaStore][
                index
              ];
              const tones = [
                "from-violet-50 to-indigo-50 text-violet-600",
                "from-cyan-50 to-blue-50 text-cyan-700",
                "from-fuchsia-50 to-pink-50 text-fuchsia-600",
                "from-amber-50 to-orange-50 text-orange-600",
              ];
              return (
                <section
                  className={`panel kpi-card kpi-${index} bg-linear-to-br ${tones[index]}`}
                  key={label}
                >
                  <span className="mb-5 flex size-11 items-center justify-center rounded-2xl bg-white shadow-sm">
                    <Icon aria-hidden="true" />
                  </span>
                  <p className="text-sm text-slate-500">{label}</p>
                  <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-950 tabular-nums">
                    {value}
                  </p>
                  <p className="mt-2 text-xs text-slate-400">{hint}</p>
                </section>
              );
            })}
          </div>
          <section className="panel">
            <h3 className="mb-5 flex items-center gap-2 text-base font-semibold">
              <FaStore className="text-violet-500" aria-hidden="true" />
              Store breakdown
            </h3>
            <div className="store-breakdown grid gap-5 md:grid-cols-3">
              {shops.map((shop) => (
                <div
                  className={`rounded-2xl p-4 ${shop.color}`}
                  key={shop.name}
                >
                  <p className="text-sm text-slate-500">{shop.name}</p>
                  <p className="mt-2 text-xl font-semibold">
                    {data.some((record) => record.shopName === shop.name)
                      ? currency(
                          data
                            .filter((record) => record.shopName === shop.name)
                            .reduce(
                              (sum, record) =>
                                sum + (Number(record.totalSale) || 0),
                              0,
                            ),
                        )
                      : "—"}
                  </p>
                  <p className="mt-2 text-xs text-slate-400">
                    Yesterday:{" "}
                    {yesterdayData.some(
                      (record) => record.shopName === shop.name,
                    )
                      ? currency(
                          yesterdayData.find(
                            (record) => record.shopName === shop.name,
                          )?.totalSale,
                        )
                      : "—"}
                  </p>
                </div>
              ))}
            </div>
          </section>
          {!data.length ? (
            <div className="panel py-12 text-center text-slate-500">
              No sales recorded for this period. Choose another date range.
            </div>
          ) : (
            <section className="panel analytics-panel">
              <div className="analytics-header">
                <div>
                  <h3>{metricTitle}</h3>
                  <strong>
                    {metricValues.length
                      ? currency(
                          metricValues.reduce((sum, value) => sum + value, 0),
                        )
                      : "—"}
                  </strong>
                </div>
                <label className="metric-select">
                  <span className="field-label">Sales metric</span>
                  <select
                    className="field"
                    value={metric}
                    onChange={(event) => setMetric(event.target.value)}
                  >
                    {metrics.map(([key, title]) => (
                      <option key={key} value={key}>
                        {title}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <StoreTrend
                key={metric}
                dates={dates}
                series={chartSeries}
                label={metricTitle}
              />
            </section>
          )}
        </>
      )}
    </div>
  );
}
