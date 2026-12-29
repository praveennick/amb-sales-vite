import React, { useEffect, useRef, useState } from "react";
import { db, doc, getDoc } from "./firebase";
import { useAuthState } from "react-firebase-hooks/auth";
import { auth } from "./firebase";
import moment from "moment";
import * as XLSX from "xlsx";
import SalesAnalytics, { SHOPS, money, sumMetric } from "./components/SalesAnalytics";
import LoadingSpinner from "./components/common/LoadingSpinner/LoadingSpinner";

const Dashboard = () => {
  const [user] = useAuthState(auth);
  const [data, setData] = useState([]);
  const [startDate, setStartDate] = useState(moment().subtract(6, "days"));
  const [endDate, setEndDate] = useState(moment());
  const [loading, setLoading] = useState(true);
  const requestId = useRef(0);
  const [reportType, setReportType] = useState("Last 7 days"); // State for dropdown selection
  const [totalReport, setTotalReport] = useState({
    "The Juice Hut": 0,
    "Bubble Tea N Cotton Candy": 0,
    "Coffee N Candy": 0,
  });
  const [yesterdayReport, setYesterdayReport] = useState({
    "The Juice Hut": 0,
    "Bubble Tea N Cotton Candy": 0,
    "Coffee N Candy": 0,
    total: 0,
  });
  const [beforeYesterdayReport, setBeforeYesterdayReport] = useState({
    "The Juice Hut": 0,
    "Bubble Tea N Cotton Candy": 0,
    "Coffee N Candy": 0,
    total: 0,
  });

  // Fetch data for yesterday and the day before
  const fetchPreviousData = async () => {
    if (!user) return;

    const shops = [
      "The Juice Hut",
      "Bubble Tea N Cotton Candy",
      "Coffee N Candy",
    ];
    const yesterday = moment().subtract(1, "days").format("DD-MM-YYYY");
    const dayBeforeYesterday = moment()
      .subtract(2, "days")
      .format("DD-MM-YYYY");

    const yesterdayData = {
      "The Juice Hut": 0,
      "Bubble Tea N Cotton Candy": 0,
      "Coffee N Candy": 0,
      total: 0,
    };

    const beforeYesterdayData = {
      "The Juice Hut": 0,
      "Bubble Tea N Cotton Candy": 0,
      "Coffee N Candy": 0,
      total: 0,
    };

    try {
      for (const shop of shops) {
        // Fetch yesterday's data
        const yesterdayDocRef = doc(db, "shops", shop, yesterday, "data");
        const yesterdayDocSnap = await getDoc(yesterdayDocRef);
        if (yesterdayDocSnap.exists()) {
          const totalSale = parseFloat(yesterdayDocSnap.data().totalSale) || 0;
          yesterdayData[shop] = totalSale;
          yesterdayData.total += totalSale;
        }

        // Fetch the day before yesterday's data
        const beforeYesterdayDocRef = doc(
          db,
          "shops",
          shop,
          dayBeforeYesterday,
          "data"
        );
        const beforeYesterdayDocSnap = await getDoc(beforeYesterdayDocRef);
        if (beforeYesterdayDocSnap.exists()) {
          const totalSale =
            parseFloat(beforeYesterdayDocSnap.data().totalSale) || 0;
          beforeYesterdayData[shop] = totalSale;
          beforeYesterdayData.total += totalSale;
        }
      }

      setYesterdayReport(yesterdayData);
      setBeforeYesterdayReport(beforeYesterdayData);
    } catch (error) {
      console.error("Error fetching previous data: ", error);
    }
  };

  const fetchDataForDate = async (shopName, date) => {
    try {
      const docRef = doc(db, "shops", shopName, date, "data");
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        return { shopName, date, ...docSnap.data() };
      }
    } catch (error) {
      console.error(`Error fetching data for ${shopName} on ${date}:`, error);
    }
    return null;
  };

  const fetchData = async (start, end) => {
    if (!user) {
      console.error("User not authenticated");
      return;
    }

    const id = ++requestId.current;
    setLoading(true);
    try {
      const shops = [
        "The Juice Hut",
        "Bubble Tea N Cotton Candy",
        "Coffee N Candy",
      ];
      const allData = [];
      const totalReport = {
        "The Juice Hut": 0,
        "Bubble Tea N Cotton Candy": 0,
        "Coffee N Candy": 0,
      };
      let currentDate = moment(start);

      while (currentDate.isSameOrBefore(end, "day")) {
        if (id !== requestId.current) return;
        const dateStr = currentDate.format("DD-MM-YYYY");
        const datePromises = shops.map((shopName) =>
          fetchDataForDate(shopName, dateStr)
        );
        const dateResults = await Promise.all(datePromises);
        dateResults.forEach((result) => {
          if (result) {
            allData.push(result);
            totalReport[result.shopName] += parseFloat(result.totalSale) || 0;
          }
        });
        currentDate.add(1, "day");
      }

      if (id === requestId.current) {
        setData(allData);
        setTotalReport(totalReport);
      }
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  };

  useEffect(() => {
    fetchPreviousData();
  }, [user]);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    const timer = setTimeout(() => fetchData(startDate, endDate), 300);
    return () => { clearTimeout(timer); requestId.current++; };
  }, [startDate, endDate, user]);

  const downloadReport = () => {
    // Format data
    const formattedData = data.map((item) => ({
      date: item.date,
      shopName: item.shopName,
      posSale: item.posSale,
      upi: item.upi,
      card: item.card,
      cashGiven: item.cashGiven,
      remaining: item.remaining,
      cash: item.cash,
      totalSale: item.totalSale,
      submittedBy: item.submittedBy,
      submissionDate: item.submissionDate,
    }));

    // Calculate totals
    const totals = {
      date: "Total",
      shopName: "",
      posSale: formattedData.reduce(
        (sum, record) => sum + (parseFloat(record.posSale) || 0),
        0
      ),
      upi: formattedData.reduce(
        (sum, record) => sum + (parseFloat(record.upi) || 0),
        0
      ),
      card: formattedData.reduce(
        (sum, record) => sum + (parseFloat(record.card) || 0),
        0
      ),
      cashGiven: formattedData.reduce(
        (sum, record) => sum + (parseFloat(record.cashGiven) || 0),
        0
      ),
      remaining: formattedData.reduce(
        (sum, record) => sum + (parseFloat(record.remaining) || 0),
        0
      ),
      cash: formattedData.reduce(
        (sum, record) => sum + (parseFloat(record.cash) || 0),
        0
      ),
      totalSale: formattedData.reduce(
        (sum, record) => sum + (parseFloat(record.totalSale) || 0),
        0
      ),
      submittedBy: "",
      submissionDate: "",
    };

    formattedData.push(totals); // Add totals row

    // Create worksheet
    const ws = XLSX.utils.json_to_sheet(formattedData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Report");

    // Define column widths
    ws["!cols"] = [
      { wch: 15 }, // date
      { wch: 25 }, // shopName
      { wch: 10 }, // posSale
      { wch: 10 }, // upi
      { wch: 10 }, // card
      { wch: 10 }, // cashGiven
      { wch: 10 }, // remaining
      { wch: 10 }, // cash
      { wch: 10 }, // totalSale
      { wch: 25 }, // submittedBy
      { wch: 20 }, // submissionDate
    ];

    // Define styles
    const headerCellStyle = {
      font: { bold: true, color: { rgb: "FFFFFF" } },
      fill: { fgColor: { rgb: "4F81BD" } },
      alignment: { horizontal: "center", vertical: "center" },
    };

    const totalRowStyle = {
      font: { bold: true, color: { rgb: "FF0000" } }, // Red color for total
      fill: { fgColor: { rgb: "FFFFE0" } }, // Light yellow background
      alignment: { horizontal: "center", vertical: "center" },
    };

    const headerRange = XLSX.utils.decode_range(ws["!ref"]);
    for (let col = headerRange.s.c; col <= headerRange.e.c; col++) {
      const cellAddress = XLSX.utils.encode_cell({
        r: headerRange.s.r,
        c: col,
      });
      if (ws[cellAddress]) {
        ws[cellAddress].s = headerCellStyle;
      }
    }

    const totalRowNumber = formattedData.length + 1; // Total row is at the end
    Object.keys(ws).forEach((cell) => {
      const cellAddress = XLSX.utils.decode_cell(cell);
      if (cellAddress.r === totalRowNumber - 1) {
        ws[cell].s = totalRowStyle;
      }
    });

    XLSX.writeFile(wb, "Report.xlsx");
  };
  // Update date range based on selected report type
  useEffect(() => {
    switch (reportType) {
      case "Last 7 days":
        setStartDate(moment().subtract(6, "days"));
        setEndDate(moment());
        break;
      case "This month":
        setStartDate(moment().startOf("month"));
        setEndDate(moment());
        break;
      // case "All time":
      //   setStartDate(moment("2020-01-01")); // Assuming data starts from 2020
      //   setEndDate(moment());
      //   break;
      case "Custom":
        break;
      default:
        setStartDate(moment().startOf("week"));
        setEndDate(moment().endOf("week"));
    }
  }, [reportType]);
  const total = sumMetric(data,"totalSale");
  const dayCount = Math.max(1,moment(endDate).startOf("day").diff(moment(startDate).startOf("day"),"days")+1);
  const change = beforeYesterdayReport.total ? (yesterdayReport.total-beforeYesterdayReport.total)/beforeYesterdayReport.total*100 : null;
  const reporting = SHOPS.filter(s=>data.some(row=>row.shopName===s.name)).length;
  return <section className="amb-page">
    <div className="amb-intro"><div><h1>Sales overview</h1><p>Monitor revenue, store performance and counter reconciliation.</p></div><button type="button" className="amb-button primary" onClick={downloadReport} disabled={!data.length}>Export XLSX</button></div>
    <div className="amb-panel amb-filters"><label className="amb-field">Report period<select value={reportType} onChange={e=>setReportType(e.target.value)}><option>Last 7 days</option><option>This month</option><option>Custom</option></select></label>
      <label className="amb-field">From<input type="date" max={endDate.format("YYYY-MM-DD")} value={startDate.format("YYYY-MM-DD")} onChange={e=>{if(e.target.value){setReportType("Custom");setStartDate(moment(e.target.value))}}}/></label>
      <label className="amb-field">To<input type="date" min={startDate.format("YYYY-MM-DD")} value={endDate.format("YYYY-MM-DD")} onChange={e=>{if(e.target.value){setReportType("Custom");setEndDate(moment(e.target.value))}}}/></label>
      <button type="button" className="amb-button" disabled={loading} onClick={()=>fetchData(startDate,endDate)}>Refresh</button></div>
    {loading?<LoadingSpinner/>:<>
      <div className="amb-kpis">
        {[["Total sales",money(total),data.length+" sales records"],["Yesterday",money(yesterdayReport.total),change===null?"No previous-day comparison":change.toFixed(1)+"% vs previous day"],["Daily average",money(total/dayCount),"Across "+dayCount+" days"],["Stores reporting",reporting+" of 3","Selected period"]].map(([name,value,detail],i)=><div className={"amb-kpi tone-"+i} key={name}><span>{name}</span><strong>{value}</strong><small>{detail}</small></div>)}
      </div>
      <SalesAnalytics data={data} startDate={startDate} endDate={endDate}/>
      <section className="amb-panel amb-performance"><h2>Store performance</h2>{SHOPS.map(shop=>{const rows=data.filter(r=>r.shopName===shop.name);return <div className="amb-performance-row" key={shop.name}><div><span className={"amb-store-mark "+shop.tone}>{shop.short}</span><strong>{shop.name}</strong></div><span className="amb-badge">{rows.length?"Reported":"No submissions"}</span><b>{rows.length?money(totalReport[shop.name]):"—"}</b></div>})}</section>
    </>}
  </section>;
};
export default Dashboard;
