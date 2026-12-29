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
