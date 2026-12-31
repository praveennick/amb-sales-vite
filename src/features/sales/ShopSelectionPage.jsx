import { Link } from "react-router-dom";
import { shops } from "../../shared/shops";

export default function ShopSelection() {
  return (
    <div className="stores-page space-y-6">
      <section className="page-hero">
        <h2>Your stores</h2>
        <p>
          Choose a location to record daily sales and reconcile your counter.
        </p>
      </section>
      <div className="studio-store-grid">
        {shops.map((shop, index) => (
          <article
            key={shop.path}
            className={`panel studio-store-card store-${index}`}
          >
            <span className="studio-store-mark">{shop.initials}</span>
            <h3>{shop.name}</h3>
            <p>Daily sales &amp; counter reconciliation</p>
            <Link className="btn-primary studio-store-action" to={shop.path}>
              Record sales
            </Link>
          </article>
        ))}
      </div>
    </div>
  );
}
