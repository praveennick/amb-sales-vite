import { useEffect, useMemo, useState } from "react";
import {
  FaPlus,
  FaCube,
  FaExclamationTriangle,
  FaCheckCircle,
  FaPen,
  FaTrash,
  FaSyncAlt,
} from "react-icons/fa";
import {
  db,
  collection,
  doc,
  getDocs,
  writeBatch,
} from "../services/firebaseDb";
import { shops } from "../lib/shops";
import { stockLeft, validateStock } from "../lib/inventory";
import LoadingSpinner from "../components/common/LoadingSpinner/LoadingSpinner";
import { useAuth } from "../context/auth";
import { recordActivity } from "../services/activity";
const units = ["pcs", "kg", "g", "L", "ml", "box", "bag", "pack"];
const quantities = ["open", "buy", "waste", "sold"];
const blank = { name: "", unit: "pcs", open: "", buy: "", waste: "", sold: "" };
const labels = {
  open: "Opening stock",
  buy: "Purchased",
  waste: "Wasted",
  sold: "Sold",
};
export default function InventoryPage() {
  const { user } = useAuth();
  const [shop, setShop] = useState(shops[0].name),
    [items, setItems] = useState([]);
  const [draft, setDraft] = useState(blank),
    [editing, setEditing] = useState(null);
  const [search, setSearch] = useState(""),
    [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [revision, setRevision] = useState(0),
    [deleting, setDeleting] = useState(null);
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    setItems([]);
    getDocs(collection(db, "inventory", shop, "items"))
      .then((snapshot) => {
        if (!cancelled)
          setItems(
            snapshot.docs.map((item) => ({ ...item.data(), id: item.id })),
          );
      })
      .catch(() => {
        if (!cancelled) setError("Could not load inventory. Please try again.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [shop, revision]);
  const filtered = useMemo(
    () =>
      items
        .filter((item) => {
          const left = stockLeft(item);
          return (
            (item.name || "")
              .toLowerCase()
              .includes(search.trim().toLowerCase()) &&
            (filter === "all" ||
              (filter === "low"
                ? left <= 5
                : filter === "mid"
                  ? left > 5 && left <= 20
                  : left > 20))
          );
        })
        .sort((a, b) => a.name.localeCompare(b.name)),
    [items, search, filter],
  );
  function quantityInputs(value, setValue) {
    return (
      <div className="grid grid-cols-2 gap-4">
        {quantities.map((key) => (
          <label key={key} className="block">
            <span className="field-label">{labels[key]}</span>
            <input
              className="field"
              type="number"
              min="0"
              step="any"
              inputMode="decimal"
              placeholder="0"
              value={value[key] ?? ""}
              onChange={(event) =>
                setValue((previous) => ({
                  ...previous,
                  [key]: event.target.value,
                }))
              }
            />
          </label>
        ))}
      </div>
    );
  }
  async function save(event, existing = false) {
    event.preventDefault();
    if (busy) return;
    const value = existing ? editing : draft;
    const message = validateStock(value);
    if (message) {
      setError(message);
      return;
    }
    setBusy(true);
    setError("");
    const payload = {
      name: value.name.trim(),
      unit: value.unit,
      ...Object.fromEntries(quantities.map((key) => [key, value[key] || "0"])),
    };
    try {
      if (existing) {
        const batch = writeBatch(db);
        batch.update(doc(db, "inventory", shop, "items", value.id), payload);
        await batch.commit();
        void recordActivity(user, "inventory.updated", { shopName: shop, item: payload.name });
        setItems((previous) =>
          previous.map((item) =>
            item.id === value.id ? { ...item, ...payload } : item,
          ),
        );
        setEditing(null);
      } else {
        const id = crypto.randomUUID();
        const batch = writeBatch(db);
        batch.set(doc(db, "inventory", shop, "items", id), payload);
        await batch.commit();
        void recordActivity(user, "inventory.created", { shopName: shop, item: payload.name });
        setItems((previous) => [...previous, { ...payload, id }]);
        setDraft(blank);
      }
    } catch {
      setError(
        "Could not save the item. Your entries are still here; please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function remove(item) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, "inventory", shop, "items", item.id));
      await batch.commit();
      void recordActivity(user, "inventory.deleted", { shopName: shop, item: item.name });
      setItems((previous) => previous.filter((entry) => entry.id !== item.id));
      setDeleting(null);
    } catch {
      setError("Could not delete the item. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="inventory-page space-y-6">
      <div className="page-hero flex flex-wrap items-end justify-between gap-4">
        <div className="hero-orb" />
        <div>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight">
            Store inventory
          </h2>
          <p className="mt-2 text-sm text-indigo-200">
            Track what comes in, what sells, and what’s left.
          </p>
        </div>
        <label className="w-full sm:w-72">
          <span className="field-label text-indigo-200">Store</span>
          <select
            className="field"
            value={shop}
            disabled={busy}
            onChange={(event) => {
              setShop(event.target.value);
              setEditing(null);
              setDeleting(null);
              setDraft(blank);
              setSearch("");
              setFilter("all");
            }}
          >
            {shops.map((entry) => (
              <option key={entry.name}>{entry.name}</option>
            ))}
          </select>
        </label>
      </div>
      {error && (
        <div role="alert" className="panel text-sm text-red-700">
          {error}
          <button
            className="btn-secondary ml-3"
            disabled={busy || loading}
            onClick={() => setRevision((value) => value + 1)}
          >
            Reload inventory
          </button>
        </div>
      )}
      <div className="stock-kpis grid gap-4 sm:grid-cols-3">
        {[
          ["Total items", items.length],
          ["Low stock", items.filter((item) => stockLeft(item) <= 5).length],
          ["Well stocked", items.filter((item) => stockLeft(item) > 20).length],
        ].map(([label, count], index) => {
          const Icon = [FaCube, FaExclamationTriangle, FaCheckCircle][index];
          const tones = [
            "from-violet-50 to-indigo-50 text-violet-600",
            "from-amber-50 to-orange-50 text-orange-600",
            "from-cyan-50 to-blue-50 text-cyan-600",
          ];
          return (
            <section
              className={`panel kpi-card kpi-${index} bg-linear-to-br ${tones[index]}`}
              key={label}
            >
              <Icon className="mb-4 text-2xl" aria-hidden="true" />
              <p className="text-sm text-slate-500">{label}</p>
              <p className="mt-2 text-2xl font-semibold">
                {loading ? "—" : count}
              </p>
            </section>
          );
        })}
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-[320px_minmax(0,1fr)]">
        <details className="panel">
          <summary className="flex items-center gap-2 font-semibold">
            <FaPlus className="text-violet-500" aria-hidden="true" />
            Add new item
          </summary>
          <form className="mt-5" onSubmit={save}>
            <fieldset disabled={busy || loading} className="space-y-4">
              <label className="block">
                <span className="field-label">Item name</span>
                <input
                  className="field"
                  placeholder="e.g. Sugar"
                  required
                  value={draft.name}
                  onChange={(event) =>
                    setDraft({ ...draft, name: event.target.value })
                  }
                />
              </label>
              <label className="block">
                <span className="field-label">Unit</span>
                <select
                  className="field"
                  value={draft.unit}
                  onChange={(event) =>
                    setDraft({ ...draft, unit: event.target.value })
                  }
                >
                  {units.map((unit) => (
                    <option key={unit}>{unit}</option>
                  ))}
                </select>
              </label>
              {quantityInputs(draft, setDraft)}
              <p className="text-xs text-slate-500">
                Left = opening + purchased − wasted − sold
              </p>
              <button className="btn-primary w-full">
                {busy ? "Saving…" : "Add item"}
              </button>
            </fieldset>
          </form>
        </details>
        <section className="min-w-0 space-y-4">
          <div className="stock-toolbar flex gap-3">
            <input
              type="search"
              className="field flex-1"
              aria-label="Search inventory"
              placeholder="Search items…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <button
              className="btn-secondary"
              disabled={busy || loading}
              onClick={() => setRevision((value) => value + 1)}
            >
              <FaSyncAlt aria-hidden="true" /> Refresh
            </button>
          </div>
          <div className="stock-filters flex flex-wrap gap-2">
            {[
              ["all", "All items"],
              ["low", "Low · ≤ 5"],
              ["mid", "Medium · 6–20"],
              ["high", "Good · > 20"],
            ].map(([id, label]) => (
              <button
                key={id}
                aria-pressed={filter === id}
                onClick={() => setFilter(id)}
                className={`min-h-11 rounded-xl border px-4 text-sm font-medium ${filter === id ? "border-violet-700 bg-violet-700 text-white" : "border-slate-200 bg-white text-slate-600"}`}
              >
                {label}
              </button>
            ))}
          </div>
          {loading ? (
            <LoadingSpinner />
          ) : !filtered.length ? (
            <div className="panel py-12 text-center text-sm text-slate-500">
              {items.length
                ? "No items match your search or filter."
                : "No items yet. Add your first stock item to get started."}
            </div>
          ) : (
            <div className="grid items-start gap-4 2xl:grid-cols-2">
              {filtered.map((item) => (
                <article key={item.id} className="panel stock-card">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h3 className="break-words font-semibold capitalize">
                        {item.name}
                      </h3>
                      <p className="stock-meta"><span className={"stock-status " + (stockLeft(item) <= 5 ? "low" : stockLeft(item) <= 20 ? "mid" : "high")}>{stockLeft(item) <= 5 ? "Low" : stockLeft(item) <= 20 ? "Medium" : "Good"}</span>{item.unit}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-xs text-slate-500">Remaining</p>
                      <p
                        className={`mt-1 text-2xl font-semibold ${stockLeft(item) <= 5 ? "text-red-700" : "text-violet-700"}`}
                      >
                        {stockLeft(item)}
                      </p>
                    </div>
                  </div>
                  {editing?.id === item.id ? (
                    <form
                      className="mt-5"
                      onSubmit={(event) => save(event, true)}
                    >
                      <fieldset disabled={busy} className="space-y-4">
                        {quantityInputs(editing, setEditing)}
                        <div className="flex gap-2">
                          <button className="btn-primary flex-1">Save</button>
                          <button
                            type="button"
                            className="btn-secondary flex-1"
                            onClick={() => setEditing(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      </fieldset>
                    </form>
                  ) : (
                    <>
                      <details className="stock-details"><summary>Stock movements</summary><dl className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3">
                        {quantities.map((key) => (
                          <div key={key}>
                            <dt className="text-xs text-slate-500">
                              {labels[key]}
                            </dt>
                            <dd className="mt-1 text-sm font-medium">
                              {item[key] || "0"}
                            </dd>
                          </div>
                        ))}
                      </dl></details>
                      <div className="stock-actions">
                        <button
                          className="btn-secondary flex-1"
                          disabled={busy}
                          onClick={() => {
                            setEditing({ ...item });
                            setDeleting(null);
                          }}
                        >
                          <FaPen aria-hidden="true" /> Edit
                        </button>
                        <button
                          className="btn-danger"
                          disabled={busy}
                          onClick={() => setDeleting(item.id)}
                        >
                          <FaTrash aria-hidden="true" /> Delete
                        </button>
                      </div>
                    </>
                  )}
                  {deleting === item.id && (
                    <div
                      role="alert"
                      className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800"
                    >
                      <p>Delete “{item.name}”? This cannot be undone.</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          className="btn-primary from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700"
                          disabled={busy}
                          onClick={() => remove(item)}
                        >
                          Delete item
                        </button>
                        <button
                          className="btn-secondary"
                          disabled={busy}
                          onClick={() => setDeleting(null)}
                        >
                          Keep item
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
