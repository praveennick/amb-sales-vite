import React, { useState, useEffect, useCallback } from "react";
import {
    db,
    collection,
    doc,
    addDoc,
    getDocs,
    updateDoc,
    deleteDoc,
} from "./firebase";
import { useAuthState } from "react-firebase-hooks/auth";
import { auth } from "./firebase";
import moment from "moment";
import StackedColumn from "./components/charts/StackedColumn";
import { money } from "./components/SalesAnalytics";
import { useTheme } from "./components/common/Theme";
import LoadingSpinner from "./components/common/LoadingSpinner/LoadingSpinner";

const DailySpends = () => {
    const { theme } = useTheme();
    const [user] = useAuthState(auth);
    const [selectedDate, setSelectedDate] = useState(new Date());
    const [title, setTitle] = useState("");
    const [price, setPrice] = useState("");
    const [spendsForDay, setSpendsForDay] = useState([]);
    const [loading, setLoading] = useState(false);
    const [monthlySpends, setMonthlySpends] = useState([]);
    const [editingId, setEditingId] = useState(null);
    const [editTitle, setEditTitle] = useState("");
    const [editPrice, setEditPrice] = useState("");
    const [deleteId, setDeleteId] = useState(null);
    const [refresh, setRefresh] = useState(false);

    const daysInMonth = moment(selectedDate).daysInMonth();
    const chartCategories = Array.from({ length: daysInMonth }, (_, i) =>
        moment(selectedDate).date(i + 1).format("DD-MM-YYYY")
    );

    // Fetch daily spends (for selected day)
    const fetchSpendsForDay = useCallback(async (dateObj) => {
        const dateStr = moment(dateObj).format("DD-MM-YYYY");
        const spendsRef = collection(db, "dailySpends", dateStr, "spends");
        const snapshot = await getDocs(spendsRef);
        return snapshot.docs.map((doc) => ({
            id: doc.id,
            ref: doc.ref,
            ...doc.data(),
        }));
    }, []);

    // Fetch all spends for month (in parallel)
    const fetchMonthlySpends = useCallback(async (monthObj) => {
        const promises = [];
        for (let d = 1; d <= daysInMonth; d++) {
            let dateStr = moment(monthObj).date(d).format("DD-MM-YYYY");
            const spendsRef = collection(db, "dailySpends", dateStr, "spends");
            promises.push(
                getDocs(spendsRef).then(snapshot =>
                    snapshot.docs.map(doc => ({
                        id: doc.id,
                        date: dateStr,
                        ...doc.data(),
                    }))
                )
            );
        }
        const spendsArr = await Promise.all(promises);
        return spendsArr.flat();
    }, [daysInMonth]);

    // Main data loading effect
    useEffect(() => {
        let mounted = true;
        setLoading(true);

        // Load both day and month spends in parallel
        Promise.all([
            fetchSpendsForDay(selectedDate),
            fetchMonthlySpends(selectedDate),
        ]).then(([daySpends, monthSpends]) => {
            if (mounted) {
                setSpendsForDay(daySpends);
                setMonthlySpends(monthSpends);
                setLoading(false);
            }
        });

        return () => { mounted = false };
    }, [selectedDate, user, refresh, fetchSpendsForDay, fetchMonthlySpends]);

    // Chart: day-wise spend for month
    const spendsPerDay = chartCategories.map((dateStr) =>
        monthlySpends
            .filter((spend) => spend.date === dateStr)
            .reduce((sum, spend) => sum + Number(spend.price), 0)
    );
    const chartSeries = [
        {
            name: "Daily Spend",
            data: spendsPerDay,
        },
    ];

    // Total for month
    const monthlyTotal = monthlySpends.reduce((acc, curr) => acc + Number(curr.price), 0);

    // Add spend
    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!title || !price) return;
        setLoading(true);
        const dateStr = moment(selectedDate).format("DD-MM-YYYY");
        const spendsRef = collection(db, "dailySpends", dateStr, "spends");
        await addDoc(spendsRef, {
            title,
            price: Number(price),
            submittedBy: user?.email,
            submissionDate: moment().format("DD-MM-YYYY HH:mm:ss"),
        });
        setTitle("");
        setPrice("");
        // Only refresh the minimal required data
        const [daySpends, monthSpends] = await Promise.all([
            fetchSpendsForDay(selectedDate),
            fetchMonthlySpends(selectedDate),
        ]);
        setSpendsForDay(daySpends);
        setMonthlySpends(monthSpends);
        setLoading(false);
    };

    // Edit
    const startEdit = (spend) => {
        setEditingId(spend.id);
        setEditTitle(spend.title);
        setEditPrice(spend.price);
    };
    const cancelEdit = () => {
        setEditingId(null);
        setEditTitle("");
        setEditPrice("");
    };
    const saveEdit = async (spend) => {
        if (!editTitle || !editPrice) return;
        setLoading(true);
        await updateDoc(
            doc(
                db,
                "dailySpends",
                moment(selectedDate).format("DD-MM-YYYY"),
                "spends",
                spend.id
            ),
            {
                title: editTitle,
                price: Number(editPrice),
            }
        );
        cancelEdit();
        // Refresh only what's needed
        const [daySpends, monthSpends] = await Promise.all([
            fetchSpendsForDay(selectedDate),
            fetchMonthlySpends(selectedDate),
        ]);
        setSpendsForDay(daySpends);
        setMonthlySpends(monthSpends);
        setLoading(false);
    };

    // Delete
    const confirmDelete = async (spend) => {
        setLoading(true);
        await deleteDoc(
            doc(
                db,
                "dailySpends",
                moment(selectedDate).format("DD-MM-YYYY"),
                "spends",
                spend.id
            )
        );
        setDeleteId(null);
        // Refresh only what's needed
        const [daySpends, monthSpends] = await Promise.all([
            fetchSpendsForDay(selectedDate),
            fetchMonthlySpends(selectedDate),
        ]);
        setSpendsForDay(daySpends);
        setMonthlySpends(monthSpends);
        setLoading(false);
    };

    return <section className="amb-page amb-expenses">
      <div className="amb-intro"><div><h1>Daily expenses</h1><p>Track purchases, monthly spending and expense records.</p></div></div>
      <div className="amb-kpis amb-expense-kpis"><div className="amb-kpi tone-0"><span>{moment(selectedDate).format("MMMM YYYY")}</span><strong>{money(monthlyTotal)}</strong><small>Monthly spending</small></div><div className="amb-kpi tone-2"><span>Selected day</span><strong>{money(spendsForDay.reduce((sum,row)=>sum+Number(row.price),0))}</strong><small>{spendsForDay.length} expense records</small></div></div>
      <section className="amb-panel amb-form-section"><h2>Add expense</h2><form className="amb-expense-form" onSubmit={handleSubmit}>
        <label className="amb-field">Expense date<input type="date" value={moment(selectedDate).format("YYYY-MM-DD")} onChange={e=>{if(e.target.value)setSelectedDate(new Date(e.target.value))}}/></label>
        <label className="amb-field">Purchase<input value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Milk, sugar" required/></label>
        <label className="amb-field">Amount (₹)<input type="number" inputMode="decimal" value={price} onChange={e=>setPrice(e.target.value)} required/></label>
        <button className="amb-button primary" type="submit" disabled={loading}>Add expense</button>
      </form></section>
      <div className="amb-analytics-grid"><section className="amb-panel amb-breakdown"><h2>Expense ledger</h2><p className="amb-muted">{moment(selectedDate).format("D MMM YYYY")}</p>
        {loading?<LoadingSpinner/>:!spendsForDay.length?<p className="amb-empty">No expenses recorded.</p>:spendsForDay.map(spend=><div className="amb-expense-row" key={spend.id}>{editingId===spend.id?<><label className="amb-field">Purchase<input value={editTitle} onChange={e=>setEditTitle(e.target.value)}/></label><label className="amb-field">Amount<input type="number" inputMode="decimal" value={editPrice} onChange={e=>setEditPrice(e.target.value)}/></label><div className="amb-table-actions"><button className="amb-button primary" onClick={()=>saveEdit(spend)}>Save</button><button className="amb-button" onClick={cancelEdit}>Cancel</button></div></>:<><div><strong>{spend.title}</strong><b>{money(spend.price)}</b></div><div className="amb-table-actions"><button className="amb-button" onClick={()=>startEdit(spend)}>Edit</button><button className="amb-button danger" onClick={()=>setDeleteId(spend.id)}>Delete</button></div></>}</div>)}
        {deleteId&&<div className="amb-confirm"><p>Delete this expense?</p><div className="amb-table-actions"><button className="amb-button danger" onClick={()=>confirmDelete({id:deleteId})}>Delete</button><button className="amb-button" onClick={()=>setDeleteId(null)}>Cancel</button></div></div>}
      </section><section className="amb-panel amb-form-section"><h2>Monthly spending</h2><StackedColumn options={{chart:{type:"bar",toolbar:{show:false},background:"transparent"},theme:{mode:theme},colors:["#7760d8"],dataLabels:{enabled:false},xaxis:{categories:chartCategories.map(d=>moment(d,"DD-MM-YYYY").format("D MMM")),labels:{rotate:0,hideOverlappingLabels:true}},tooltip:{y:{formatter:money}}}} series={chartSeries}/></section></div>
    </section>;
};
export default DailySpends;
