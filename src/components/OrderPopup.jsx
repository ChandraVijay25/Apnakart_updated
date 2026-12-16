/* Popup shown right after a logged-in customer places an order */
import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useApp } from "../state/AppContext.jsx";
import { formatINR } from "../utils/format.js";

export default function OrderPopup() {
  const { lastOrder, dismissOrder } = useApp();
  const navigate = useNavigate();

  useEffect(() => {
    if (!lastOrder) return;
    const onKey = e => { if (e.key === "Escape") dismissOrder(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lastOrder, dismissOrder]);

  if (!lastOrder) return null;
  const go = path => { dismissOrder(); navigate(path); };

  return (
    <div className="modal-backdrop" onClick={dismissOrder}>
      <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="order-popup-title" onClick={e => e.stopPropagation()}>
        <div className="modal-check">✓</div>
        <h2 id="order-popup-title">Order placed successfully!</h2>
        <p className="muted">Thank you for shopping with ApnaKart.</p>
        <div className="modal-details">
          <div className="row-between"><span>Order ID</span><strong>{lastOrder.shortId}</strong></div>
          <div className="row-between"><span>Items</span><strong>{lastOrder.items.reduce((n, i) => n + i.qty, 0)}</strong></div>
          <div className="row-between"><span>Payment</span><strong>{lastOrder.method}</strong></div>
          <div className="row-between"><span>Total</span><strong>{formatINR(lastOrder.total)}</strong></div>
        </div>
        <div className="row" style={{ justifyContent: "center", marginTop: 14 }}>
          <button className="btn primary" onClick={() => go("/account")}>View my orders</button>
          <button className="btn" onClick={() => go("/products")}>Continue shopping</button>
        </div>
      </div>
    </div>
  );
}
