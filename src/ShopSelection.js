import React from "react";
import { Link } from "react-router-dom";
import { useAuthState } from "react-firebase-hooks/auth";
import { auth } from "./firebase";


const ShopSelection = () => {
    const [user] = useAuthState(auth);

    const shops = [
        { name: "The Juice Hut", path: "/submit/juice-hut" },
        { name: "Bubble Tea N Cotton Candy", path: "/submit/bubble-tea" },
        { name: "Coffee N Candy", path: "/submit/coffee-candy" },
    ];
    console.log("user", user)

    return <section className="amb-page">
      <div className="amb-intro"><div><h1>Your stores</h1><p>Choose a location to record daily sales and reconcile your counter.</p></div></div>
      <div className="amb-store-grid">{shops.map((shop,i) => <article key={shop.path} className={"amb-panel amb-store-card "+["juice","bubble","coffee"][i]}>
        <span className="amb-store-mark large">{["JH","BT","CC"][i]}</span><h2>{shop.name}</h2>
        <p>Daily sales & counter reconciliation</p>
        <Link className="amb-button store-action" to={shop.path}>Record sales</Link>
      </article>)}</div>
    </section>;
};
export default ShopSelection;
