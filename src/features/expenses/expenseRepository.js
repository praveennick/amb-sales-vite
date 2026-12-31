import {
  collection,
  db,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "../../services/firebaseDb";
import { mapLimit } from "../../shared/async";
import { documentDate } from "../../shared/format";

const READ_CONCURRENCY = 8;
const expensesPath = (date) => ["dailySpends", documentDate(date), "spends"];
const expenseDocument = (date, id) => doc(db, ...expensesPath(date), id);

export async function readMonthlyExpenses(dates, signal) {
  const rows = await mapLimit(
    dates,
    async (date) => {
      const snapshot = await getDocs(collection(db, ...expensesPath(date)));
      return snapshot.docs.map((entry) => ({
        ...entry.data(),
        id: entry.id,
        date,
      }));
    },
    READ_CONCURRENCY,
    signal,
  );
  return rows.flat();
}

export async function createExpense(date, values, submittedBy) {
  const id = crypto.randomUUID();
  const payload = { ...values, submittedBy, submissionDate: serverTimestamp() };
  await setDoc(expenseDocument(date, id), payload);
  return { ...payload, id, date };
}

export function updateExpense(date, id, values) {
  return updateDoc(expenseDocument(date, id), values);
}

export function deleteExpense(date, id) {
  return deleteDoc(expenseDocument(date, id));
}
