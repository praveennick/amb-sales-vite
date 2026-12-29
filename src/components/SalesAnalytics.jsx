import { useMemo, useState } from "react";
import Chart from "react-apexcharts";
import moment from "moment";
import { useTheme } from "./common/Theme";

export const SHOPS = [
  { name: "The Juice Hut", tone: "juice", short: "JH", color: "#129d88" },
  { name: "Bubble Tea N Cotton Candy", tone: "bubble", short: "BT", color: "#7760d8" },
  { name: "Coffee N Candy", tone: "coffee", short: "CC", color: "#ce8a35" },
];
export const METRICS = [
  ["totalSale", "Total sales"], ["posSale", "POS sales"], ["cash", "Cash sales"],
  ["upi", "UPI"], ["card", "Card"], ["cashGiven", "Cash given"], ["remaining", "Difference from POS"],
];
export const money = value => Number(value || 0).toLocaleString("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2, minimumFractionDigits: 0 });
export const metricValue = (record, key) => {
  const value = record?.[key];
  if (value === undefined || value === null || value === "") return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
};
export function buildSeries(data, dates, key) {
  const indexed = new Map(data.map(row => [row.shopName + "|" + row.date, row]));
  return SHOPS.map(shop => {
    const values = dates.map(date => metricValue(indexed.get(shop.name + "|" + date), key));
    return { ...shop, values, count: values.filter(x => x !== null).length,
      total: values.reduce((sum, value) => sum + (value ?? 0), 0) };
  });
}
export function sumMetric(data,key) { return data.reduce((sum,row) => sum + (metricValue(row,key) ?? 0),0); }
export default function SalesAnalytics({ data, startDate, endDate }) {
  const { theme } = useTheme();
  const [key, setKey] = useState("totalSale");
  const [view, setView] = useState("trend");
  const [exact, setExact] = useState(false);
  const [point, setPoint] = useState(null);
  const dates = useMemo(() => {
    const result = [];
    for (let day = moment(startDate).startOf("day"); day.isValid() && day.isSameOrBefore(endDate,"day"); day.add(1,"day")) result.push(day.format("DD-MM-YYYY"));
    return result;
  }, [startDate,endDate]);
  const series = buildSeries(data,dates,key), label = METRICS.find(m => m[0] === key)[1];
  const reported = series.filter(s=>s.count).length;
  const total = series.reduce((sum,s)=>sum+s.total,0);
  const max = Math.max(1,...series.map(s=>Math.abs(s.total)));
  const colors = theme === "dark" ? ["#4dd9ba","#a199ff","#f5b46f"] : SHOPS.map(s=>s.color);
  const options = {
    chart: { id: "amb-sales-trend", type: "line", toolbar: { show: false }, zoom: { enabled: false }, background: "transparent", foreColor: theme === "dark" ? "#aab8cc" : "#65738a", events: { dataPointSelection: (_,__,config)=>setPoint(config.dataPointIndex) } },
    colors, theme:{mode:theme}, stroke: { width: 2.5, curve: "straight" },
    markers:{size:4,hover:{size:7}}, dataLabels:{enabled:false}, legend:{show:false},
    tooltip:{shared:false,intersect:true,y:{formatter:v=>v==null?"No submission":money(v)}},
    grid:{borderColor:theme==="dark"?"#29374d":"#dfe5ef"},
    xaxis:{categories:dates.map(d=>moment(d,"DD-MM-YYYY").format("D MMM")),labels:{rotate:0,hideOverlappingLabels:true,trim:true}},
    yaxis:{labels:{formatter:v=>Math.abs(v)>=1000?"₹"+(v/1000).toFixed(1).replace(/\.0$/,"")+"k":money(v)}},
    responsive:[{breakpoint:600,options:{xaxis:{tickAmount:4},markers:{size:3},chart:{height:220}}}]
  };
  const selectMetric = value => {setKey(value);setPoint(null);};
  const pointIndex = point !== null && point >= 0 && point < dates.length ? point : null;
  return <div className="amb-analytics-grid">
    <section className="amb-panel amb-analytics">
      <div className="amb-panel-head"><div><span className="amb-muted">{label}</span><h2 className="amb-chart-value">{reported?money(total):"—"}</h2></div><div className="amb-chart-controls"><span className="amb-badge">{moment(startDate).format("D MMM")} – {moment(endDate).format("D MMM YYYY")}</span><div className="amb-segment"><button className={view==="trend"?"active":""} onClick={()=>{setView("trend");setPoint(null)}}>Daily trend</button><button className={view==="stores"?"active":""} onClick={()=>setView("stores")}>By store</button></div></div></div>
      <div className="amb-metric-tabs">{METRICS.map(([id,name])=><button key={id} className={key===id?"active":""} onClick={()=>selectMetric(id)}>{name}</button>)}</div>
      <label className="amb-field amb-mobile-metric">Sales metric<select value={key} onChange={e=>selectMetric(e.target.value)}>{METRICS.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
      <div className="amb-chart-stores">{series.map(s=><div key={s.name} className={"amb-store-summary "+s.tone}><strong>{s.name}</strong><b>{s.count?money(s.total):"—"}</b><small>{s.count?s.count+" of "+dates.length+" days reported":"No submissions"}</small></div>)}</div>
      {view==="trend" ? <div className="amb-trend">
        {reported>0?<Chart options={options} series={series.map(s=>({name:s.name,data:s.values}))} type="line" height={270} width="100%"/>:<div className="amb-empty">No submitted sales for this period.</div>}
        {pointIndex!==null&&<div className="amb-point-detail"><strong>{moment(dates[pointIndex],"DD-MM-YYYY").format("D MMM")}</strong>{series.map(s=><span key={s.name} className={s.tone}>{s.short} <b>{s.values[pointIndex]===null?"—":money(s.values[pointIndex])}</b></span>)}</div>}
      </div>:<div className="amb-comparison">{series.map(s=><div key={s.name} className={s.tone}><div><strong>{s.name}</strong><span>{s.count?money(s.total):"No submissions"}</span></div><div className={"amb-comparison-track"+(!s.count?" unreported":"")}><span style={{width:s.count?Math.abs(s.total)/max*100+"%":"0%"}}/></div></div>)}</div>}
      <div className="amb-chart-footer"><span>{reported} of 3 stores reporting · unsubmitted dates are not plotted</span><button type="button" className="amb-button text" onClick={()=>setExact(v=>!v)}>{exact?"Hide exact values":"View exact values"}</button></div>
      {exact&&<div className="amb-exact">{dates.map((date,i)=><article key={date}><div><strong>{moment(date,"DD-MM-YYYY").format("D MMM YYYY")}</strong><b>{series.some(s=>s.values[i]!==null)?money(series.reduce((sum,s)=>sum+(s.values[i]??0),0)):"—"}</b></div><div>{series.map(s=><span key={s.name} className={s.tone}>{s.short}<b>{s.values[i]===null?"—":money(s.values[i])}</b></span>)}</div></article>)}</div>}
    </section>
    <section className="amb-panel amb-breakdown"><h2>Sales breakdown</h2><p className="amb-muted">Select a metric to inspect its trend.</p>{METRICS.slice(1).map(([id,name])=><button key={id} className={"amb-metric-line "+(key===id?"active":"")} onClick={()=>selectMetric(id)}><span>{name}</span><b>{data.some(r=>metricValue(r,id)!==null)?money(sumMetric(data,id)):"—"}</b></button>)}</section>
  </div>;
}
