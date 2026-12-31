export function reportedValue(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function buildStoreSeries(records, dates, shops, metric) {
  const lookup = new Map(
    records.map((record) => [record.isoDate + "|" + record.shopName, record]),
  );
  return shops.map((shop) => ({
    name: shop.name,
    data: dates.map((date) =>
      reportedValue(lookup.get(date + "|" + shop.name)?.[metric]),
    ),
  }));
}

// Use a common signed scale so negative reconciliation amounts draw left of zero.
export function comparisonScale(totals) {
  const values = totals.filter((value) => value !== null);
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const range = max - min || 1;
  const zero = min === 0 ? 0 : (-min / range) * 100;
  return {
    zero,
    hasNegative: min < 0,
    hasPositive: max > 0,
    bars: totals.map((value) => ({
      left: Math.min(zero, (((value ?? 0) - min) / range) * 100),
      width: (Math.abs(value ?? 0) / range) * 100,
    })),
  };
}
