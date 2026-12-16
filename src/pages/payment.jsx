/* Payment page: login required, places order and shows confirmation popup */
import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useApp } from "../state/AppContext.jsx";
import { useAuth } from "../state/AuthContext.jsx";
import { formatINR } from "../utils/format.js";
import PaymentOptions from "../components/paymentoptions.jsx";

export default function Payment() {
  const { totals, cart, placeOrder } = useApp();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [method, setMethod] = useState("UPI");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Login is required before ordering; come back here afterwards (cart is kept in memory).
  useEffect(() => {
    if (!loading && !user) navigate("/login", { replace: true, state: { from: "/payment" } });
  }, [loading, user, navigate]);

  async function onPlaceOrder() {
    if (busy) return;
    setBusy(true); setError("");
    const res = await placeOrder(method);
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    navigate("/order-success", { state: { id: res.id } });
  }

  if (loading || !user) return <div className="card">Checking your login…</div>;
  if (!cart.length) return <div className="card">Your cart is empty. <Link to="/products">Continue shopping</Link></div>;

  return (
    <div className="grid" style={{ gap: 12 }}>
      <div className="card">
        <div className="row-between">
          <div style={{ fontWeight: 700 }}>Payable Amount</div>
          <div className="price">{formatINR(totals.total)}</div>
        </div>
      </div>
      <PaymentOptions method={method} setMethod={setMethod} onPlaceOrder={onPlaceOrder} busy={busy} />
      {error && <div className="auth-message" role="alert">{error}</div>}
    </div>
  );
}
