import { test } from "node:test";
import { deepEqual, equal } from "node:assert/strict";
import {
  buildStoreSeries,
  comparisonScale,
  reportedValue,
} from "../../src/features/sales/analytics.js";
import { shops } from "../../src/shared/shops.js";

test("all three stores have separate series; zero is distinct from missing", () => {
  const dates = ["2026-12-23", "2026-12-24"];
  const series = buildStoreSeries(
    [
      { shopName: shops[0].name, isoDate: dates[0], remaining: "0" },
      { shopName: shops[1].name, isoDate: dates[1], remaining: "-50" },
    ],
    dates,
    shops,
    "remaining",
  );
  deepEqual(
    series.map((entry) => entry.data),
    [
      [0, null],
      [null, -50],
      [null, null],
    ],
  );
  equal(reportedValue(""), null);
  equal(reportedValue("not valid"), null);
});

test("store comparison positions positive and negative values around a shared zero", () => {
  const scale = comparisonScale([-100, 100, null]);
  equal(scale.zero, 50);
  equal(scale.hasNegative, true);
  deepEqual(scale.bars, [
    { left: 0, width: 50 },
    { left: 50, width: 50 },
    { left: 50, width: 0 },
  ]);
  equal(comparisonScale([0, null, null]).zero, 0);
});
