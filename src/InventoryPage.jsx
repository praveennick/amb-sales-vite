import React, { useEffect, useMemo, useState } from "react";
import {
  db,
  collection,
  addDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
} from "./firebase";
import { useAuthState } from "react-firebase-hooks/auth";
import { auth } from "./firebase";
import { adminEmails } from "./adminEmails";
import ToastHandler from "./components/common/ToastHandler";

const SHOP_OPTIONS = [
  { id: "The Juice Hut", label: "The Juice Hut" },
  { id: "Bubble Tea N Cotton Candy", label: "Bubble Tea N Cotton Candy" },
  { id: "Coffee N Candy", label: "Coffee N Candy" },
];

const UNIT_OPTIONS = ["pcs", "kg", "g", "L", "ml", "box", "bag", "pack"];

const emptyNewItem = {
  name: "",
  unit: "pcs",
  open: "",
  buy: "",
  waste: "",
  sold: "",
};

// stock level filter helpers
const STOCK_FILTERS = [
  { id: "all", label: "All", className: "text-slate-600" },
  { id: "low", label: "Low", className: "text-red-500" }, // red
  { id: "mid", label: "Medium", className: "text-amber-500" }, // orange
  { id: "high", label: "Good", className: "text-emerald-600" }, // green
];

const matchesStockFilter = (left, filterId) => {
  if (filterId === "low") return left <= 5;
  if (filterId === "mid") return left > 5 && left <= 20;
  if (filterId === "high") return left > 20;
  // "all"
  return true;
};

const InventoryPage = () => {
  const [user] = useAuthState(auth);
  const [shopId, setShopId] = useState(SHOP_OPTIONS[0].id);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  const [newItem, setNewItem] = useState(emptyNewItem);
  const [adding, setAdding] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [editDraft, setEditDraft] = useState(null);

  const [editingId, setEditingId] = useState(null);
  const [savingId, setSavingId] = useState(null);
  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] = useState("all"); // NEW

  const isAdmin = user && adminEmails.includes(user.email || "");

  // --------- Helpers ---------
  const calcLeft = (item) => {
    const open = parseFloat(item.open) || 0;
    const buy = parseFloat(item.buy) || 0;
    const waste = parseFloat(item.waste) || 0;
    const sold = parseFloat(item.sold) || 0;
    return open + buy - waste - sold;
  };

  const filteredItems = useMemo(() => {
    const term = search.trim().toLowerCase();

    return items.filter((it) => {
      const matchesSearch = !term ? true : it.name.toLowerCase().includes(term);

      const left = calcLeft(it);
      const matchesLevel = matchesStockFilter(left, stockFilter);

      return matchesSearch && matchesLevel;
    });
  }, [items, search, stockFilter]);

  const loadItems = async (selectedShopId = shopId) => {
    if (!user || !isAdmin) return;
    setLoading(true);
    try {
      const colRef = collection(db, "inventory", selectedShopId, "items");
      const snapshot = await getDocs(colRef);
      const data = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));
      setItems(data);
    } catch (err) {
      console.error("Error loading inventory:", err);
      ToastHandler.error("Failed to load inventory");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user && isAdmin) {
      loadItems();
    }
  }, [user, isAdmin, shopId]);

  const handleNewItemChange = (field, value) => {
    setNewItem((prev) => ({ ...prev, [field]: value }));
  };

  const handleAddItem = async (e) => {
    e.preventDefault();
    if (!newItem.name.trim()) {
      ToastHandler.error("Item name is required");
      return;
    }
    setAdding(true);
    try {
      const colRef = collection(db, "inventory", shopId, "items");
      const payload = {
        name: newItem.name.trim(),
        unit: newItem.unit,
        open: newItem.open || "0",
        buy: newItem.buy || "0",
        waste: newItem.waste || "0",
        sold: newItem.sold || "0",
      };
      const docRef = await addDoc(colRef, payload);
      setItems((prev) => [...prev, { id: docRef.id, ...payload }]);
      setNewItem(emptyNewItem);
      setAddOpen(false);
      ToastHandler.success("Item added");
    } catch (err) {
      console.error("Error adding item:", err);
      ToastHandler.error("Failed to add item");
    } finally {
      setAdding(false);
    }
  };

  const handleSaveItem = async (item) => {
    setSavingId(item.id);
    try {
      const docRef = doc(db, "inventory", shopId, "items", item.id);
      await updateDoc(docRef, {
        name: item.name,
        unit: item.unit,
        open: item.open || "0",
        buy: item.buy || "0",
        waste: item.waste || "0",
        sold: item.sold || "0",
      });
      setItems(prev => prev.map(row => row.id === item.id ? { ...row, ...item } : row));
      ToastHandler.success("Item updated");
      setEditingId(null);
    } catch (err) {
      console.error("Error updating item:", err);
      ToastHandler.error("Failed to update item");
    } finally {
      setSavingId(null);
    }
  };

  const handleDeleteItem = async (id) => {
    if (!window.confirm("Delete this item?")) return;
    try {
      const docRef = doc(db, "inventory", shopId, "items", id);
      await deleteDoc(docRef);
      setItems((prev) => prev.filter((i) => i.id !== id));
      ToastHandler.success("Item deleted");
    } catch (err) {
      console.error("Error deleting item:", err);
      ToastHandler.error("Failed to delete item");
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center text-center px-4">
        <p className="text-sm text-gray-600">
          Please login to view the inventory.
        </p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center text-center px-4">
        <p className="text-sm text-gray-600">
          Only admins can view and edit this page.
        </p>
      </div>
    );
  }

  const number = n => Number(n || 0).toLocaleString("en-IN");
  const stockStatus = left => left <= 5 ? ["Low","low"] : left <= 20 ? ["Medium","mid"] : ["Good","high"];
  const fields = [["open","Opening"],["buy","Purchased"],["waste","Wasted"],["sold","Sold"]];
  const openEdit = item => { setEditingId(item.id); setEditDraft({...item}); };
  const closeEdit = () => { setEditingId(null); setEditDraft(null); };
  const formFields = (value, update) => <>
    <label className="amb-field">Item name<input required value={value.name || ""} onChange={e=>update("name",e.target.value)} placeholder="e.g. Sugar"/></label>
    <label className="amb-field">Unit<select value={value.unit} onChange={e=>update("unit",e.target.value)}>{UNIT_OPTIONS.map(u=><option key={u}>{u}</option>)}</select></label>
    <div className="amb-fields">{fields.map(([key,label])=><label className="amb-field" key={key}>{label}<input type="number" inputMode="decimal" value={value[key] ?? ""} onChange={e=>update(key,e.target.value)}/></label>)}</div>
    <p className="amb-muted">Remaining = opening + purchased − wasted − sold.</p>
  </>;
  return <section className="amb-page amb-inventory">
    <div className="amb-intro"><div><h1>Store inventory</h1><p>Track stock movements and remaining quantities.</p></div><button type="button" className="amb-button primary" onClick={()=>setAddOpen(true)}>＋ Add item</button></div>
    <label className="amb-field amb-shop-picker">Store<select value={shopId} onChange={e=>{setShopId(e.target.value);setItems([]);closeEdit();setSearch("");setStockFilter("all")}}>{SHOP_OPTIONS.map(shop=><option key={shop.id} value={shop.id}>{shop.label}</option>)}</select></label>
    <div className="amb-kpis amb-stock-kpis">
      {[["Total items",items.length,"All stock records","tone-0"],["Low stock",items.filter(i=>calcLeft(i)<=5).length,"Remaining ≤ 5","stock-low"],["Well stocked",items.filter(i=>calcLeft(i)>20).length,"Remaining > 20","stock-high"]].map(([title,count,detail,tone])=><div className={"amb-kpi "+tone} key={title}><span>{title}</span><strong>{count}</strong><small>{detail}</small></div>)}
    </div>
    <section className="amb-panel amb-stock-panel">
      <h2>Inventory items</h2>
      <div className="amb-stock-toolbar"><input aria-label="Search inventory" placeholder="Search inventory" value={search} onChange={e=>setSearch(e.target.value)}/><button className="amb-button" type="button" onClick={()=>loadItems()} disabled={loading}>Refresh</button></div>
      <div className="amb-stock-filters">{STOCK_FILTERS.map(f=><button className={stockFilter===f.id?"active":""} key={f.id} onClick={()=>setStockFilter(f.id)}>{f.label}{f.id!=="all"&&<small>{({low:"≤ 5",mid:"6–20",high:"> 20"})[f.id]}</small>}</button>)}</div>
      {loading?<div className="amb-empty" role="status">Loading inventory…</div>:filteredItems.length===0?<div className="amb-empty">No items found. Adjust the filters or add an item.</div>:<>
        <div className="amb-stock-table-wrap"><table className="amb-stock-table"><thead><tr><th>Item name</th><th>Unit</th>{fields.map(([key,label])=><th key={key}>{label}</th>)}<th>Remaining</th><th>Status</th><th>Actions</th></tr></thead><tbody>{filteredItems.map(item=>{const left=calcLeft(item),[status,tone]=stockStatus(left);return <tr key={item.id}><td>{item.name}</td><td>{item.unit}</td>{fields.map(([key])=><td key={key}>{number(item[key])}</td>)}<td className={"stock-"+tone}><b>{number(left)}</b></td><td><span className={"amb-stock-status stock-"+tone}>{status}</span></td><td><div className="amb-table-actions"><button className="amb-button" onClick={()=>openEdit(item)}>Edit</button><button className="amb-button danger" onClick={()=>handleDeleteItem(item.id)}>Delete</button></div></td></tr>})}</tbody></table></div>
        <div className="amb-stock-list">{filteredItems.map(item=><InventoryCard key={item.id} item={item} left={calcLeft(item)} status={stockStatus(calcLeft(item))} onEdit={()=>openEdit(item)} onDelete={()=>handleDeleteItem(item.id)}/>)}</div>
      </>}
      <div className="amb-list-footer"><span>{filteredItems.length} {filteredItems.length===1?"item":"items"}</span><span>{shopId}</span></div>
    </section>
    {addOpen&&<div className="amb-modal-backdrop" onClick={()=>!adding&&setAddOpen(false)}><form className="amb-sheet" role="dialog" aria-modal="true" aria-label="Add inventory item" onClick={e=>e.stopPropagation()} onSubmit={handleAddItem}><header><h2>Add inventory item</h2><button className="amb-button" type="button" disabled={adding} onClick={()=>setAddOpen(false)} aria-label="Close">×</button></header><div className="amb-sheet-body">{formFields(newItem,handleNewItemChange)}</div><footer><button className="amb-button" type="button" onClick={()=>setAddOpen(false)} disabled={adding}>Cancel</button><button className="amb-button primary" type="submit" disabled={adding}>{adding?"Saving…":"Add item"}</button></footer></form></div>}
    {editingId&&editDraft&&<div className="amb-modal-backdrop" onClick={()=>!savingId&&closeEdit()}><form className="amb-sheet" role="dialog" aria-modal="true" aria-label="Edit inventory item" onClick={e=>e.stopPropagation()} onSubmit={e=>{e.preventDefault();handleSaveItem(editDraft)}}><header><h2>Edit inventory item</h2><button className="amb-button" type="button" disabled={!!savingId} onClick={closeEdit} aria-label="Close">×</button></header><div className="amb-sheet-body">{formFields(editDraft,(key,value)=>setEditDraft(prev=>({...prev,[key]:value})))}</div><footer><button className="amb-button" type="button" onClick={closeEdit} disabled={!!savingId}>Cancel</button><button className="amb-button primary" type="submit" disabled={!!savingId}>{savingId?"Saving…":"Save changes"}</button></footer></form></div>}
  </section>;
};
export function InventoryCard({item,left,status,onEdit,onDelete}) {
  const [expanded,setExpanded]=useState(false);
  return <article className="amb-stock-card"><div className="amb-stock-card-head"><div><h3>{item.name}</h3><div className="amb-stock-sub"><span className={"amb-stock-status stock-"+status[1]}>{status[0]}</span> {item.unit}</div></div><div className={"amb-stock-balance stock-"+status[1]}><small>Remaining</small><strong>{Number(left).toLocaleString("en-IN")}</strong></div></div><div className="amb-stock-actions"><button type="button" className="amb-button" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?"Hide":"Details"}</button><button className="amb-button subtle" onClick={onEdit}>Edit</button><button className="amb-button danger" onClick={onDelete}>Delete</button></div>{expanded&&<div className="amb-stock-movements">{[["open","Opening"],["buy","Purchased"],["waste","Wasted"],["sold","Sold"]].map(([key,label])=><div key={key}><small>{label}</small><b>{Number(item[key]||0).toLocaleString("en-IN")}</b></div>)}</div>}</article>;
}
export default InventoryPage;
