import React, { useState } from "react";
import { db, doc, setDoc } from "./firebase";
import { useAuthState } from "react-firebase-hooks/auth";
import { auth } from "./firebase";
import moment from "moment";
import { useNavigate } from "react-router-dom";
import { money } from './components/SalesAnalytics';
import ToastHandler from "./components/common/ToastHandler";

const DataSubmission = ({ shopName }) => {
  const [data, setData] = useState({
    upi: "",
    card: "",
    notes500: "",
    notes200: "",
    notes100: "",
    notes50: "",
    notes20: "",
    notes10: "",
    cash: "",
    totalSale: "",
    posSale: "",
    remaining: "",
    cashGiven: "",
    counterCash: "",
    expenses: "",  // New field added
  });
  const [errors, setErrors] = useState({});
  const [user] = useAuthState(auth);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const navigate = useNavigate();

  const handleDateChange = (date) => {
    setSelectedDate(date);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setData((prevData) => {
      const newData = { ...prevData, [name]: value };

      // Calculate the total amount for notes
      const notes500Amount = (parseInt(newData.notes500) || 0) * 500;
      const notes200Amount = (parseInt(newData.notes200) || 0) * 200;
      const notes100Amount = (parseInt(newData.notes100) || 0) * 100;
      const notes50Amount = (parseInt(newData.notes50) || 0) * 50;
      const notes20Amount = (parseInt(newData.notes20) || 0) * 20;
      const notes10Amount = (parseInt(newData.notes10) || 0) * 10;

      // Calculate the cash field based on the notes entered and add expenses
      const totalCash = (
        notes500Amount +
        notes200Amount +
        notes100Amount +
        notes50Amount +
        notes20Amount +
        notes10Amount +
        (parseFloat(newData.expenses) || 0)  // Add expenses to cash
      );

      // Subtract counter cash from cash
      newData.cash = totalCash - (parseFloat(newData.counterCash) || 0);

      // Automatically calculate the total sale
      const upi = parseFloat(newData.upi) || 0;
      const card = parseFloat(newData.card) || 0;
      const cash = parseFloat(newData.cash) || 0;
      newData.totalSale = (upi + card + cash);

      // Automatically calculate the remaining amount
      if (newData.posSale !== "") {
        const totalSale = parseFloat(newData.totalSale) || 0;
        const posSale = parseFloat(newData.posSale) || 0;
        newData.remaining = (totalSale - posSale);
      }

      return newData;
    });

    setErrors({ ...errors, [name]: "" }); // Clear error for the field
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      console.error("User not authenticated");
      return;
    }

    const formattedDate = moment(selectedDate).format("DD-MM-YYYY");
    const formattedSubmissionDate = moment().format("DD-MM-YYYY HH:mm:ss");

    // Validate the form
    let valid = true;
    let newErrors = {};
    for (let key in data) {
      if (data[key] === "" && key !== "notes500" && key !== "notes200" && key !== "notes100" && key !== "notes50" && key !== "notes20" && key !== "notes10") {
        newErrors[key] = "This field is required";
        valid = false;
      }
    }
    setErrors(newErrors);

    if (!valid) {
      console.error("Validation failed");
      return;
    }

    try {
      // Reference to the document for the given date (using a consistent document ID)
      const docRef = doc(db, "shops", shopName, formattedDate, "data");

      // Set the document, replacing any existing data
      await setDoc(docRef, {
        ...data,
        shopName,
        submissionDate: formattedSubmissionDate,
        submittedBy: user.email,
      });

      // Reset the form
      setData({
        upi: "",
        card: "",
        notes500: "",
        notes200: "",
        notes100: "",
        notes50: "",
        notes20: "",
        notes10: "",
        cash: "",
        totalSale: "",
        posSale: "",
        remaining: "",
        cashGiven: "",
        counterCash: "",
        expenses: "",  // Reset new field
      });
      setErrors({});
      setSelectedDate(new Date());

      // Display success message
      ToastHandler.success("Data submitted successfully!");

      // Navigate back to the shop selection after a short delay
      setTimeout(() => {
        navigate("/shopSelection");
      }, 1000);
    } catch (error) {
      console.error("Error setting document: ", error);
      ToastHandler.error("Failed to submit data. Please try again.");
    }
  };

  const field = (name,label,notes=false) => <label className="amb-field" key={name} htmlFor={name}>{label}<input type="number" id={name} name={name} step={notes?"1":"any"} inputMode={notes?"numeric":"decimal"} value={data[name]} placeholder="0" onChange={handleChange}/>{errors[name]&&<span className="amb-error">{errors[name]}</span>}</label>;
  const noteTotal = [500,200,100,50,20,10].reduce((sum,n)=>sum+(parseInt(data["notes"+n])||0)*n,0);
  return <section className="amb-page">
    <div className="amb-intro"><div><h1>{shopName}</h1><p>Daily close · record sales and reconcile your counter.</p></div><label className="amb-field">Sales date<input type="date" value={moment(selectedDate).format("YYYY-MM-DD")} onChange={e=>{if(e.target.value)handleDateChange(new Date(e.target.value))}}/></label></div>
    <form className="amb-sales-form" onSubmit={handleSubmit}>
      <div className="amb-sales-inputs">
        <section className="amb-panel amb-form-section"><h2>Digital payments</h2><p className="amb-muted">Enter amounts received directly.</p><div className="amb-fields">{field("upi","UPI amount")}{field("card","Card amount")}</div></section>
        <section className="amb-panel amb-form-section"><div className="amb-section-heading"><div><h2>Cash denomination count</h2><p className="amb-muted">Enter the number of notes.</p></div><b>{money(noteTotal)}</b></div><div className="amb-denominations">{[500,200,100,50,20,10].map(n=><div className="amb-denom" key={n}>{field("notes"+n,"₹"+n,true)}<span>{money((parseInt(data["notes"+n])||0)*n)}</span></div>)}</div></section>
        <section className="amb-panel amb-form-section"><h2>Counter reconciliation</h2><div className="amb-fields">{field("expenses","Expenses")}{field("counterCash","Counter cash")}{field("posSale","POS sales")}{field("cashGiven","Cash given")}</div></section>
      </div>
      <aside className="amb-panel amb-receipt" id="sales-review"><span className="amb-muted">Daily sales summary</span><h2>{money(data.totalSale)}</h2><p>{shopName}</p>{[["cash","Cash sales"],["upi","UPI"],["card","Card"],["remaining","Difference from POS"]].map(([key,label])=><div className="amb-receipt-row" key={key}><span>{label}</span><b>{data[key]===""?"—":money(data[key])}</b>{errors[key]&&<span className="amb-error">{errors[key]}</span>}</div>)}{errors.totalSale&&<p className="amb-error">{errors.totalSale}</p>}<p className="amb-muted">Cash = notes + expenses − counter cash. Total = cash + UPI + card.</p><button className="amb-button primary" type="submit">Save daily sales</button></aside>
      <div className="amb-sale-bar"><div><small>Daily sales total</small><b>{money(data.totalSale)}</b></div><button className="amb-button primary" type="button" onClick={()=>document.getElementById("sales-review")?.scrollIntoView({behavior:"smooth",block:"start"})}>Review &amp; save</button></div>
    </form>
  </section>;
};
export default DataSubmission;
