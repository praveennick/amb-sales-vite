import DateField from "../../shared/ui/DateField";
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
} from "react-icons/fa";
import { useEffect, useMemo, useState } from "react";
import { shops } from "../../shared/shops";
import {
  currency,
  dateRange,
  displayDate,
  localDate,
  presetRange,
  submissionStatusDate,
} from "../../shared/format";
import { readSales } from "./salesRepository";
import StoreTrend from "./StoreTrend";
import { buildStoreSeries } from "./analytics";
import LoadingSpinner from "../../shared/ui/LoadingSpinner";
import ToastHandler from "../../shared/toast";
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
  const [filtersOpen, setFiltersOpen] = useState(false);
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
      const { exportSales } = await import("./exportSales");
      await exportSales(data, range);
    } catch {
      ToastHandler.error("Could not export the report. Please try again.");
    } finally {
      setExporting(false);
    }
  }
  return (
    <div className="studio-dashboard">
      <div className="page-hero flex flex-wrap items-end justify-between gap-4">
        <div className="hero-orb" />
        <div>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            Sales overview
          </h2>
          <p className="mt-2 text-sm text-indigo-200">
            Monitor revenue, store performance and counter reconciliation.
          </p>
        </div>
        <button
          className="btn-primary studio-export"
          disabled={
            loading || !valid || !data.length || Boolean(error) || exporting
          }
          onClick={download}
        >
          <FaFileDownload aria-hidden="true" />
          {exporting ? "Preparing…" : "Export Excel"}
        </button>
      </div>
      <section className="panel studio-datebar" aria-label="Report filters">
        <div className="studio-period">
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
        <button
          type="button"
          className="btn-secondary studio-dates-toggle"
          aria-expanded={filtersOpen}
          aria-controls="report-dates"
          onClick={() => setFiltersOpen(!filtersOpen)}
        >
          <FaCalendarDay aria-hidden="true" />{" "}
          {filtersOpen ? "Hide dates" : "Dates"}
        </button>
        <div
          id="report-dates"
          className={filtersOpen ? "studio-dates is-open" : "studio-dates"}
        >
          {["start", "end"].map((key) => (
            <div className="studio-date" key={key}>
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
        </div>
        <p className="studio-date-caption">
          {displayDate(range.start)} – {displayDate(range.end)}
        </p>
      </section>
      {!loading && !error && (
        <section
          className={
            missingForStatus.length
              ? "panel studio-status pending"
              : "panel studio-status"
          }
        >
          <span className="studio-status-dot" aria-hidden="true" />
          <h3>Yesterday’s submissions</h3>
          <p>
            {missingForStatus.length
              ? `Waiting for ${missingForStatus.map((shop) => shop.name).join(", ")}.`
              : "All stores have submitted sales for yesterday."}{" "}
            Business day closes at 12:00 AM IST.
          </p>
          {missingForStatus.length > 0 && (
            <strong>{missingForStatus.length} pending</strong>
          )}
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
          <div className="dashboard-kpis studio-kpis">
            {[
              [
                "Total sales",
                data.length ? currency(total) : "—",
                data.length + " sales records",
              ],
              [
                "Yesterday",
                yesterdayData.length ? currency(yesterdayTotal) : "—",
                yesterdayData.length && previousTotal
                  ? (
                      ((yesterdayTotal - previousTotal) / previousTotal) *
                      100
                    ).toFixed(1) + "% vs previous day"
                  : "No previous-day baseline",
              ],
              [
                "Daily average",
                data.length ? currency(total / dates.length) : "—",
                "Across " + dates.length + " calendar days",
              ],
              [
                "Stores reporting",
                new Set(data.map((record) => record.shopName)).size +
                  " of " +
                  shops.length,
                "In the selected period",
              ],
            ].map(([label, value, hint], index) => {
              const Icon = [FaChartLine, FaCalendarDay, FaChartBar, FaStore][
                index
              ];
              return (
                <section
                  className={`studio-kpi studio-kpi-${index}`}
                  key={label}
                >
                  <span className="studio-kpi-icon">
                    <Icon aria-hidden="true" />
                  </span>
                  <p className="studio-kpi-label">{label}</p>
                  <p className="studio-kpi-value">{value}</p>
                  <p className="studio-kpi-hint">{hint}</p>
                </section>
              );
            })}
          </div>
          <div className="studio-analytics">
            <section className="panel analytics-panel studio-chart">
              {!data.length && (
                <p className="studio-chart-empty">
                  No sales recorded for this period. Choose another date range.
                </p>
              )}
              <StoreTrend
                dates={dates}
                series={chartSeries}
                label={metricTitle}
                total={
                  metricValues.length
                    ? currency(
                        metricValues.reduce((sum, value) => sum + value, 0),
                      )
                    : "—"
                }
                dateLabel={
                  displayDate(range.start) + " – " + displayDate(range.end)
                }
                metricControls={
                  <>
                    <div
                      className="studio-metric-tabs"
                      aria-label="Sales metric options"
                    >
                      {metrics.map(([key, title], index) => (
                        <button
                          key={key}
                          type="button"
                          aria-label={title}
                          aria-pressed={metric === key}
                          onClick={() => setMetric(key)}
                        >
                          {
                            [
                              "Total",
                              "POS",
                              "Cash",
                              "UPI",
                              "Card",
                              "Cash given",
                              "Difference from POS",
                            ][index]
                          }
                        </button>
                      ))}
                    </div>
                    <label className="metric-select studio-metric-select">
                      <span className="field-label">Sales metric</span>
                      <select
                        className="field"
                        aria-label="Sales metric"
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
                  </>
                }
              />
            </section>
            <section className="panel studio-breakdown">
              <h3>Sales breakdown</h3>
              <p>Select a metric to inspect its daily trend.</p>
              <div className="studio-breakdown-rows">
                {metrics.slice(1).map(([key, title]) => (
                  <button
                    type="button"
                    key={key}
                    aria-pressed={metric === key}
                    onClick={() => setMetric(key)}
                  >
                    <span>{title}</span>
                    <strong>
                      {data.length
                        ? currency(
                            data.reduce(
                              (sum, row) => sum + (Number(row[key]) || 0),
                              0,
                            ),
                          )
                        : "—"}
                    </strong>
                  </button>
                ))}
              </div>
              <footer>
                <span>All figures in INR</span>
                <span>{dates.length} days</span>
              </footer>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
