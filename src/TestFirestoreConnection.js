import React, { useState, useEffect } from "react";
import { db, doc, getDoc } from "./firebase";
import { auth } from "./firebase";
import { onAuthStateChanged } from "firebase/auth";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { money } from "./components/SalesAnalytics";

const TestFirestoreConnection = () => {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [data, setData] = useState({});
  const [user, setUser] = useState(null);

  const shops = ["The Juice Hut", "Bubble Tea N Cotton Candy", "Coffee N Candy"]; // List of shop names

  useEffect(() => {
    onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) {
        console.log("user", currentUser);
        setUser(currentUser);
      } else {
        console.log("No user is signed in");
      }
    });
  }, []);

  const fetchData = async () => {
    if (!user) {
      console.error("User not authenticated");
      return;
    }

    const formattedDate = selectedDate.toISOString().split("T")[0].split("-").reverse().join("-"); // Format date as DD-MM-YYYY

    try {
      console.log("Fetching data for date:", formattedDate);

      const allData = {};
      for (const shopName of shops) {
        console.log(`Fetching data for shop: ${shopName}`);

        // Create a reference to the specific document
        const docRef = doc(db, "shops", shopName, formattedDate, "data");
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          console.log(`Document data for ${shopName}:`, docSnap.data());
          allData[shopName] = docSnap.data();
        } else {
          console.log(`No data for ${shopName} on ${formattedDate}`);
          allData[shopName] = null;
        }
      }

      setData(allData);
    } catch (error) {
      console.error("Error fetching data: ", error);
    }
  };

  useEffect(() => {
    fetchData(); // Fetch data when the selected date changes
  }, [selectedDate, user]);

  const [selectedShop,setSelectedShop] = useState(shops[1]);
  const record = data[selectedShop];
  const fields = [["upi","UPI"],["card","Card"],["cash","Cash sales"],["totalSale","Total sales"],["posSale","POS sales"],["remaining","Difference from POS"],["counterCash","Counter cash"],["expenses","Expenses"],["cashGiven","Cash given"]];
  return <section className="amb-page"><div className="amb-intro"><div><h1>Sales records</h1><p>Review the original daily entries for each store.</p></div><label className="amb-field">Sales date<DatePicker selected={new Date(selectedDate.getTime()+selectedDate.getTimezoneOffset()*60000)} onChange={date=>date&&setSelectedDate(date)} dateFormat="dd-MM-yyyy"/></label></div>
    <div className="amb-record-layout"><section className="amb-panel amb-record-select"><h2>Stores</h2>{shops.map((name,i)=><button key={name} type="button" className={selectedShop===name?"active":""} onClick={()=>setSelectedShop(name)}><span className={"amb-store-mark "+["juice","bubble","coffee"][i]}>{["JH","BT","CC"][i]}</span><span><strong>{name}</strong><small>{data[name]?money(data[name].totalSale):"No record"}</small></span></button>)}</section>
    <section className="amb-panel amb-record-detail"><h2>{selectedShop}</h2>{record?<><p className="amb-muted">{record.submissionDate || "Daily submission"}</p><div className="amb-record-total"><span>Total sales</span><b>{money(record.totalSale)}</b></div><div className="amb-record-columns"><div><h3>Payments & reconciliation</h3>{fields.map(([key,label])=><div className="amb-receipt-row" key={key}><span>{label}</span><b>{record[key]==null||record[key]===""?"—":money(record[key])}</b></div>)}</div><div><h3>Cash denominations</h3>{[500,200,100,50,20,10].map(n=><div className="amb-receipt-row" key={n}><span>₹{n} notes</span><b>{record["notes"+n]??"—"}</b></div>)}</div></div><p className="amb-muted amb-wrap">Submitted by {record.submittedBy || "—"}</p></>:<div className="amb-empty">No sales recorded for this store and date.</div>}</section></div></section>;
};
export default TestFirestoreConnection;
