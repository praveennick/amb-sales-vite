import { useEffect, useMemo, useState } from "react";
import {
  FaPlus,
  FaCube,
  FaExclamationTriangle,
  FaCheckCircle,
  FaPen,
  FaTrash,
  FaSyncAlt,
  FaChevronDown,
  FaSearch,
} from "react-icons/fa";
import {
  createInventoryItem,
  deleteInventoryItem,
  readInventory,
  updateInventoryItem,
} from "./inventoryRepository";
import StockQuantityFields from "./StockQuantityFields";
import { shops } from "../../shared/shops";
import {
  inventoryValues,
  STOCK_FIELDS,
  STOCK_FILTERS,
  stockDetails,
  validateStock,
} from "./inventoryModel";
import LoadingSpinner from "../../shared/ui/LoadingSpinner";
import { useAuth } from "../auth/auth";
import { recordActivity } from "../../services/activity";
const units = ["pcs", "kg", "g", "L", "ml", "box", "bag", "pack"];
const blank = { name: "", unit: "pcs", open: "", buy: "", waste: "", sold: "" };
export default function InventoryPage() {
  const { user } = useAuth();
  const [shop, setShop] = useState(shops[0].name),
    [items, setItems] = useState([]);
  const [addOpen, setAddOpen] = useState(false);
  const [expanded, setExpanded] = useState(() => new Set());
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
    readInventory(shop)
      .then((rows) => {
        if (!cancelled) setItems(rows);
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
  const stock = useMemo(
    () => items.map((item) => ({ item, ...stockDetails(item) })),
    [items],
  );
  const term = search.trim().toLowerCase();
  const filtered = stock
    .filter(
      ({ item, status }) =>
        (item.name || "").toLowerCase().includes(term) &&
        (filter === "all" || status.id === filter),
    )
    .sort((a, b) => (a.item.name || "").localeCompare(b.item.name || ""));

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
    const payload = inventoryValues(value);
    try {
      if (existing) {
        await updateInventoryItem(shop, value.id, payload);
        void recordActivity(user, "inventory.updated", {
          shopName: shop,
          item: payload.name,
        });
        setItems((previous) =>
          previous.map((item) =>
            item.id === value.id ? { ...item, ...payload } : item,
          ),
        );
        setEditing(null);
      } else {
        const created = await createInventoryItem(shop, payload);
        void recordActivity(user, "inventory.created", {
          shopName: shop,
          item: payload.name,
        });
        setItems((previous) => [...previous, created]);
        setDraft(blank);
        setAddOpen(false);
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
      await deleteInventoryItem(shop, item.id);
      void recordActivity(user, "inventory.deleted", {
        shopName: shop,
        item: item.name,
      });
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
      <div className="page-hero inventory-heading flex flex-wrap items-end justify-between gap-4">
        <div className="hero-orb" />
        <div>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight">
            Store inventory
          </h2>
          <p className="mt-2 text-sm text-indigo-200">
            Track what comes in, what sells, and what’s left.
          </p>
        </div>
        <button
          className="btn-primary"
          type="button"
          aria-controls="stock-editor"
          aria-expanded={addOpen}
          disabled={busy || loading}
          onClick={() => setAddOpen(!addOpen)}
        >
          <FaPlus aria-hidden="true" /> {addOpen ? "Close form" : "Add item"}
        </button>
      </div>
      <label className="studio-stock-store">
        <span className="field-label text-indigo-200">Store</span>
        <select
          className="field"
          value={shop}
          disabled={busy}
          onChange={(event) => {
            setShop(event.target.value);
            setAddOpen(false);
            setExpanded(new Set());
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
      <div className="stock-kpis studio-kpis studio-stock-kpis">
        {[
          ["Total items", items.length],
          [
            "Low stock",
            stock.filter(({ status }) => status.id === "low").length,
          ],
          [
            "Well stocked",
            stock.filter(({ status }) => status.id === "high").length,
          ],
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
      {addOpen && (
        <form
          id="stock-editor"
          className="panel studio-action-form"
          onSubmit={save}
        >
          <fieldset disabled={busy || loading} className="studio-action-fields">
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
            <StockQuantityFields value={draft} setValue={setDraft} />
            <p className="text-xs text-slate-500">
              Left = opening + purchased − wasted − sold
            </p>
            <button className="btn-primary w-full">
              {busy ? "Saving…" : "Save item"}
            </button>
          </fieldset>
        </form>
      )}
      <section className="panel min-w-0 space-y-4 studio-stock-list">
        <h3>Inventory items</h3>
        <p className="studio-section-subtitle">
          Search, filter and maintain stock information.
        </p>

        <div className="stock-toolbar flex gap-3">
          <div className="stock-search">
            <FaSearch aria-hidden="true" />
            <input
              type="search"
              className="field"
              aria-label="Search inventory"
              placeholder="Search items…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <button
            className="btn-secondary"
            disabled={busy || loading}
            onClick={() => setRevision((value) => value + 1)}
          >
            <FaSyncAlt aria-hidden="true" /> Refresh
          </button>
        </div>
        <div className="stock-filters flex flex-wrap gap-2">
          {STOCK_FILTERS.map(([id, label]) => (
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
          <div className="stock-card-grid">
            {filtered.map(({ item, remaining, status }) => (
              <article
                key={item.id}
                className={"panel stock-card stock-level-" + status.id}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h3 className="break-words font-semibold capitalize">
                      {item.name}
                    </h3>
                    <p className="stock-meta">
                      <span className={"stock-status " + status.id}>
                        {status.label}
                      </span>
                      {item.unit}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-xs text-slate-500">Remaining</p>
                    <p className="stock-remaining mt-1 text-2xl font-semibold">
                      {remaining}
                    </p>
                  </div>
                </div>
                {editing?.id === item.id ? (
                  <form
                    className="mt-5"
                    onSubmit={(event) => save(event, true)}
                  >
                    <fieldset disabled={busy} className="space-y-4">
                      <StockQuantityFields
                        value={editing}
                        setValue={setEditing}
                      />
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
                    <div className="stock-actions">
                      <button
                        type="button"
                        className="btn-secondary stock-movements-toggle"
                        aria-label="Stock movements"
                        aria-expanded={expanded.has(item.id)}
                        onClick={() =>
                          setExpanded((previous) => {
                            const next = new Set(previous);
                            if (next.has(item.id)) next.delete(item.id);
                            else next.add(item.id);
                            return next;
                          })
                        }
                      >
                        <FaChevronDown aria-hidden="true" />{" "}
                        {expanded.has(item.id) ? "Hide" : "Details"}
                      </button>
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
                    {expanded.has(item.id) && (
                      <dl className="stock-movement-values">
                        {STOCK_FIELDS.map(([key, label]) => (
                          <div key={key}>
                            <dt>{label}</dt>
                            <dd>{item[key] || "0"}</dd>
                          </div>
                        ))}
                      </dl>
                    )}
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
        {!loading && (
          <footer className="stock-list-footer">
            <span>
              {filtered.length} of {items.length} items
            </span>
            <span>{shop}</span>
          </footer>
        )}
      </section>
    </div>
  );
}
