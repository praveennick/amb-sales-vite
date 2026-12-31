import { localDate, documentDate } from "../../src/shared/format";
const listeners = new Set();
export const app = {};
export const auth = {},
  db = {};
export class GoogleAuthProvider {}
const getUser = () =>
  localStorage.getItem("test-role") === "guest"
    ? null
    : {
        uid: "test-user",
        displayName: "Test Team",
        email:
          localStorage.getItem("test-role") === "staff"
            ? "staff@example.com"
            : "admin@abc.com",
      };
export function onAuthStateChanged(_auth, listener) {
  listeners.add(listener);
  queueMicrotask(() => {
    if (listeners.has(listener)) listener(getUser());
  });
  return () => listeners.delete(listener);
}
export async function signOut() {
  localStorage.setItem("test-role", "guest");
  listeners.forEach((listener) => listener(null));
}
export async function signInWithEmailAndPassword() {
  localStorage.setItem("test-role", "admin");
  listeners.forEach((listener) => listener(getUser()));
}
export const signInWithPopup = signInWithEmailAndPassword;
const path = (_db, ...parts) => parts.join("/");
export const doc = path,
  collection = path;
export const serverTimestamp = () => ({
  seconds: Math.floor(Date.now() / 1000),
  toDate: () => new Date(),
});
let sequence = 0;
const store = new Map();
window.__testReads = [];
window.__testWrites = [];
async function wait() {
  await new Promise((resolve) =>
    setTimeout(resolve, Number(localStorage.getItem("test-delay")) || 10),
  );
  if (localStorage.getItem("test-fail") === "true")
    throw new Error("Simulated offline");
}
export async function getDoc(reference) {
  window.__testReads.push(reference);
  await wait();
  const saved = store.get(reference);
  const date = reference.split("/")[2];
  const current = date === documentDate(localDate());
  const data =
    (store.has(reference) ? saved : undefined) ||
    (current && !store.has(reference)
      ? {
          totalSale: 1250,
          posSale: 1200,
          remaining: -50,
          cash: 500,
          upi: 500,
          card: 250,
          cashGiven: 500,
          submittedBy: "staff@example.com",
          notes500: 1,
          expenses: 0,
          counterCash: 0,
        }
      : null);
  return { exists: () => Boolean(data), data: () => data };
}
export async function getDocs(reference) {
  window.__testReads.push(reference);
  await wait();
  if (!store.has(reference)) {
    const rows = reference.includes("/history")
      ? []
      : reference === "users"
        ? [
            { id: "test-user", email: "admin@abc.com" },
            { id: "another-user", email: "manager@example.com" },
          ]
        : reference.startsWith("inventory/")
          ? [
              {
                id: "sugar",
                name: "Sugar",
                unit: "kg",
                open: "10",
                buy: "5",
                waste: "1",
                sold: "2",
              },
            ]
          : reference.includes(documentDate(localDate()))
            ? [{ id: "milk", title: "Milk", price: 80 }]
            : [];
    store.set(reference, rows);
  }
  return {
    docs: store
      .get(reference)
      .map(({ id, ...data }) => ({ id, data: () => ({ ...data }) })),
  };
}
export async function setDoc(reference, data) {
  await wait();
  store.set(reference, data);
  if (
    reference.startsWith("inventory/") ||
    reference.startsWith("dailySpends/")
  ) {
    const key = reference.slice(0, reference.lastIndexOf("/"));
    const id = reference.split("/").at(-1);
    const rows = store.get(key) || [];
    store.set(key, [...rows.filter((row) => row.id !== id), { ...data, id }]);
  }
  if (!reference.startsWith("users/"))
    window.__testWrites.push({ reference, data });
  roleListeners.forEach((notify) => notify());
}
export async function addDoc(reference, data) {
  await wait();
  const id = "new-" + ++sequence;
  store.set(reference, [...(store.get(reference) || []), { ...data, id }]);
  window.__testWrites.push({ reference, data });
  return { id };
}
export async function updateDoc(reference, data) {
  await wait();
  const key = reference.slice(0, reference.lastIndexOf("/")),
    id = reference.split("/").at(-1);
  store.set(
    key,
    store
      .get(key)
      .map((item) => (item.id === id ? { ...item, ...data } : item)),
  );
  window.__testWrites.push({ reference, data });
  roleListeners.forEach((notify) => notify());
}
export async function deleteDoc(reference) {
  await wait();
  if (reference.startsWith("shops/") || reference.startsWith("admins/")) {
    store.set(reference, null);
  } else {
    const key = reference.slice(0, reference.lastIndexOf("/")),
      id = reference.split("/").at(-1);
    store.set(
      key,
      store.get(key).filter((item) => item.id !== id),
    );
  }
  roleListeners.forEach((notify) => notify());
  window.__testWrites.push({ reference });
}

export function writeBatch() {
  const writes = [];
  return {
    set(reference, data) {
      writes.push({ reference, data });
    },
    update(reference, data) {
      writes.push({ reference, data, update: true });
    },
    delete(reference) {
      writes.push({ reference, remove: true });
    },
    async commit() {
      await wait();
      for (const write of writes) {
        if (write.remove) store.set(write.reference, null);
        else if (write.update)
          store.set(write.reference, {
            ...(store.get(write.reference) || {}),
            ...write.data,
          });
        else store.set(write.reference, write.data);
        window.__testWrites.push(write);
      }
      roleListeners.forEach((notify) => notify());
    },
  };
}

const roleListeners = new Set();
export function onSnapshot(reference, next) {
  const notify = () => {
    const initial = !["staff", "pending"].includes(
      localStorage.getItem("test-role"),
    )
      ? { active: true, email: "admin@abc.com" }
      : null;
    const own = store.has("admins/test-user")
      ? store.get("admins/test-user")
      : initial;
    if (reference === "activity") {
      next({ docs: [] });
    } else if (reference === "users") {
      next({
        docs: [
          {
            id: "test-user",
            data: () => ({ email: "admin@abc.com", active: true }),
          },
          {
            id: "another-user",
            data: () => ({ email: "manager@example.com", active: false }),
          },
        ],
      });
    } else if (reference.startsWith("users/")) {
      const active = localStorage.getItem("test-role") !== "pending";
      next({
        exists: () => true,
        data: () => ({ email: getUser()?.email, active }),
      });
    } else if (reference === "admins") {
      const entries = new Map([
        ["admins/test-user", own],
        ...[...store].filter(([key]) => key.startsWith("admins/")),
      ]);
      next({
        docs: [...entries]
          .filter(([, value]) => value)
          .map(([key, value]) => ({
            id: key.split("/")[1],
            data: () => value,
          })),
      });
    } else next({ exists: () => Boolean(own), data: () => own });
  };
  roleListeners.add(notify);
  queueMicrotask(() => {
    if (roleListeners.has(notify)) notify();
  });
  return () => roleListeners.delete(notify);
}
