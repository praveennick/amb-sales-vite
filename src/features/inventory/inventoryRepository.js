import {
  collection,
  db,
  deleteDoc,
  doc,
  getDocs,
  setDoc,
  updateDoc,
} from "../../services/firebaseDb";

const inventoryPath = (shop) => ["inventory", shop, "items"];
const itemDocument = (shop, id) => doc(db, ...inventoryPath(shop), id);

export async function readInventory(shop) {
  const snapshot = await getDocs(collection(db, ...inventoryPath(shop)));
  return snapshot.docs.map((item) => ({ ...item.data(), id: item.id }));
}

export async function createInventoryItem(shop, values) {
  const id = crypto.randomUUID();
  await setDoc(itemDocument(shop, id), values);
  return { ...values, id };
}

export function updateInventoryItem(shop, id, values) {
  return updateDoc(itemDocument(shop, id), values);
}

export function deleteInventoryItem(shop, id) {
  return deleteDoc(itemDocument(shop, id));
}
