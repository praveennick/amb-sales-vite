export const STOCK_FIELDS = [
  ["open", "Opening stock"],
  ["buy", "Purchased"],
  ["waste", "Wasted"],
  ["sold", "Sold"],
];

const LOW_LIMIT = 5;
const MEDIUM_LIMIT = 20;
const LOW = { id: "low", label: "Low" };
const MEDIUM = { id: "mid", label: "Medium" };
const HIGH = { id: "high", label: "Good" };

export const STOCK_FILTERS = [
  ["all", "All items"],
  ["low", "Low · ≤ " + LOW_LIMIT],
  ["mid", "Medium · " + (LOW_LIMIT + 1) + "–" + MEDIUM_LIMIT],
  ["high", "Good · > " + MEDIUM_LIMIT],
];

export function stockDetails(item) {
  const remaining = stockLeft(item);
  if (remaining <= LOW_LIMIT) return { remaining, status: LOW };
  if (remaining <= MEDIUM_LIMIT) return { remaining, status: MEDIUM };
  return { remaining, status: HIGH };
}

export function inventoryValues(item) {
  return {
    name: item.name.trim(),
    unit: item.unit,
    ...Object.fromEntries(STOCK_FIELDS.map(([key]) => [key, item[key] || "0"])),
  };
}

export function stockLeft(item) {
  return (
    Math.round(
      ((Number(item.open) || 0) +
        (Number(item.buy) || 0) -
        (Number(item.waste) || 0) -
        (Number(item.sold) || 0)) *
        1000,
    ) / 1000
  );
}
export function validateStock(item) {
  if (!item.name.trim()) return "Enter an item name.";
  if (
    STOCK_FIELDS.some(
      ([key]) => !Number.isFinite(Number(item[key])) || Number(item[key]) < 0,
    )
  )
    return "Stock quantities must be valid, non-negative numbers.";
  return "";
}
