"use client";

import { useState } from "react";
import Image from "next/image";

type Plan = { id: string; name: string; price: number; period: string; desc: string; popular?: boolean };

const PLANS: Plan[] = [
  { id: "monthly", name: "Monthly",  price: 2.99,  period: "/mo",   desc: "Billed month to month" },
  { id: "yearly",  name: "Yearly",   price: 19.99, period: "/year", desc: "Save 44% vs monthly", popular: true },
  { id: "forever", name: "Lifetime", price: 49.99, period: "once",  desc: "One-time, never expires" },
];

function formatCard(v: string) {
  return v.replace(/\D/g, "").slice(0, 16).replace(/(.{4})/g, "$1 ").trim();
}
function formatExpiry(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
}

export default function RenewPage() {
  const [plan, setPlan]       = useState<Plan>(PLANS[1]);
  const [card, setCard]       = useState("");
  const [expiry, setExpiry]   = useState("");
  const [cvv, setCvv]         = useState("");
  const [name, setName]       = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone]       = useState(false);
  const [error, setError]     = useState("");

  const ownerName = new URLSearchParams(
    typeof window !== "undefined" ? window.location.search : ""
  ).get("for") || "your loved one";

  const handlePay = async () => {
    setError("");
    if (!name.trim())            { setError("Please enter the cardholder name."); return; }
    if (card.replace(/\s/g,"").length < 16) { setError("Please enter a valid 16-digit card number."); return; }
    if (expiry.length < 5)       { setError("Please enter a valid expiry date."); return; }
    if (cvv.length < 3)          { setError("Please enter the CVV."); return; }

    setLoading(true);
    await new Promise((r) => setTimeout(r, 1800)); // simulate processing
    setLoading(false);
    setDone(true);
  };

  if (done) {
    return (
      <main className="renew-page">
        <div className="renew-card">
          <div className="renew-logo-row">
            <Image src="/assets/stillhere-logo-ai.png" alt="StillHere" width={36} height={36} />
            <span className="renew-brand">STILLHERE</span>
          </div>
          <div className="renew-success">
            <div className="renew-success-icon">✓</div>
            <h1>Payment successful</h1>
            <p>
              {ownerName !== "your loved one"
                ? `${ownerName}'s`
                : "The"} legacy service has been renewed.
              Their messages will continue to be kept safe.
            </p>
            <div className="renew-receipt">
              <div className="renew-receipt-row">
                <span>Plan</span><span>{plan.name}</span>
              </div>
              <div className="renew-receipt-row">
                <span>Amount</span><span>${plan.price}</span>
              </div>
              <div className="renew-receipt-row">
                <span>Card</span><span>•••• {card.replace(/\s/g,"").slice(-4)}</span>
              </div>
            </div>
            <p className="renew-footnote">A confirmation has been sent to your email.</p>
          </div>
        </div>
        <style>{css}</style>
      </main>
    );
  }

  return (
    <main className="renew-page">
      <div className="renew-card">
        {/* Header */}
        <div className="renew-header">
          <div className="renew-logo-row">
            <Image src="/assets/stillhere-logo-ai.png" alt="StillHere" width={32} height={32} />
            <span className="renew-brand">STILLHERE</span>
          </div>
          <h1 className="renew-title">Keep the legacy alive</h1>
          <p className="renew-subtitle">
            Renewing ensures{" "}
            <strong>{ownerName !== "your loved one" ? `${ownerName}'s` : "their"}</strong>{" "}
            messages reach their loved ones when the time comes.
          </p>
        </div>

        {/* Plan selector */}
        <div className="renew-plans">
          {PLANS.map((p) => (
            <button
              key={p.id}
              className={`renew-plan${plan.id === p.id ? " selected" : ""}${p.popular ? " popular" : ""}`}
              onClick={() => setPlan(p)}
              type="button"
            >
              {p.popular && <span className="renew-badge">Most popular</span>}
              <span className="renew-plan-name">{p.name}</span>
              <span className="renew-plan-price">${p.price}<span className="renew-plan-period">{p.period}</span></span>
              <span className="renew-plan-desc">{p.desc}</span>
            </button>
          ))}
        </div>

        {/* What's included */}
        <ul className="renew-features">
          {[
            "Legacy messages delivered on time",
            "Voice calls to loved ones",
            "Secure document storage",
            "24/7 monitoring & check-ins",
          ].map((f) => (
            <li key={f}><span className="renew-check">✓</span>{f}</li>
          ))}
        </ul>

        {/* Payment form */}
        <div className="renew-form">
          <label className="renew-label">
            Cardholder name
            <input
              className="renew-input"
              placeholder="Jane Smith"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>

          <label className="renew-label">
            Card number
            <div className="renew-card-input-wrap">
              <input
                className="renew-input"
                inputMode="numeric"
                placeholder="1234 5678 9012 3456"
                value={card}
                onChange={(e) => setCard(formatCard(e.target.value))}
              />
              <span className="renew-card-icons">💳</span>
            </div>
          </label>

          <div className="renew-row">
            <label className="renew-label" style={{ flex: 1 }}>
              Expiry
              <input
                className="renew-input"
                inputMode="numeric"
                placeholder="MM/YY"
                value={expiry}
                onChange={(e) => setExpiry(formatExpiry(e.target.value))}
              />
            </label>
            <label className="renew-label" style={{ flex: 1 }}>
              CVV
              <input
                className="renew-input"
                inputMode="numeric"
                placeholder="123"
                maxLength={4}
                value={cvv}
                onChange={(e) => setCvv(e.target.value.replace(/\D/g, "").slice(0, 4))}
              />
            </label>
          </div>

          <div aria-live="polite" aria-atomic="true">
            {error && <p className="renew-error">{error}</p>}

            <button
              className="renew-pay-btn"
              disabled={loading}
              onClick={handlePay}
              type="button"
            >
              {loading ? (
                <span aria-label="Processing payment" className="renew-spinner" role="status" />
              ) : (
                <>Pay ${plan.price} — {plan.name}</>
              )}
            </button>
          </div>

          <p className="renew-secure">🔒 Secured by 256-bit SSL encryption</p>
        </div>
      </div>
      <style>{css}</style>
    </main>
  );
}

const css = `
  .renew-page {
    min-height: 100dvh;
    background: linear-gradient(135deg, #1a1a2e 0%, #16213e 60%, #0f3460 100%);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px 16px;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  }
  .renew-card {
    background: #fff;
    border-radius: 20px;
    width: 100%;
    max-width: 440px;
    overflow: hidden;
    box-shadow: 0 24px 64px rgba(0,0,0,.4);
  }
  .renew-header {
    background: #1a1a2e;
    padding: 28px 28px 24px;
    color: #fff;
  }
  .renew-logo-row {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 16px;
  }
  .renew-brand {
    color: #c9a96e;
    font-size: 15px;
    font-weight: 800;
    letter-spacing: 3px;
  }
  .renew-title {
    font-size: 22px;
    font-weight: 700;
    margin: 0 0 8px;
    color: #fff;
  }
  .renew-subtitle {
    font-size: 14px;
    color: #a0aec0;
    margin: 0;
    line-height: 1.5;
  }
  .renew-plans {
    display: flex;
    gap: 10px;
    padding: 20px 20px 0;
  }
  .renew-plan {
    flex: 1;
    border: 2px solid #e2e8f0;
    border-radius: 12px;
    padding: 12px 8px;
    background: #fff;
    cursor: pointer;
    text-align: center;
    position: relative;
    transition: all .15s;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
  }
  .renew-plan:hover { border-color: #c9a96e; }
  .renew-plan.selected {
    border-color: #c9a96e;
    background: #fffbf0;
  }
  .renew-plan.popular { border-color: #c9a96e; }
  .renew-badge {
    position: absolute;
    top: -11px;
    left: 50%;
    transform: translateX(-50%);
    background: #c9a96e;
    color: #fff;
    font-size: 10px;
    font-weight: 700;
    padding: 2px 8px;
    border-radius: 99px;
    white-space: nowrap;
    letter-spacing: .5px;
  }
  .renew-plan-name { font-size: 12px; font-weight: 700; color: #4a5568; }
  .renew-plan-price { font-size: 18px; font-weight: 800; color: #1a1a2e; line-height: 1; }
  .renew-plan-period { font-size: 11px; font-weight: 500; color: #718096; }
  .renew-plan-desc { font-size: 10px; color: #a0aec0; }
  .renew-features {
    list-style: none;
    margin: 16px 20px 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .renew-features li {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    color: #4a5568;
  }
  .renew-check {
    color: #c9a96e;
    font-size: 14px;
    font-weight: 700;
  }
  .renew-form {
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .renew-label {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 13px;
    font-weight: 600;
    color: #2d3748;
  }
  .renew-input {
    border: 1.5px solid #e2e8f0;
    border-radius: 10px;
    padding: 11px 14px;
    font-size: 15px;
    outline: none;
    transition: border-color .15s;
    width: 100%;
    box-sizing: border-box;
    background: #fafafa;
  }
  .renew-input:focus { border-color: #c9a96e; background: #fff; }
  .renew-card-input-wrap { position: relative; }
  .renew-card-icons {
    position: absolute;
    right: 12px;
    top: 50%;
    transform: translateY(-50%);
    font-size: 18px;
    pointer-events: none;
  }
  .renew-row { display: flex; gap: 12px; }
  .renew-error {
    color: #e53e3e;
    font-size: 13px;
    font-weight: 600;
    margin: 0;
  }
  .renew-pay-btn {
    background: linear-gradient(135deg, #c9a96e, #b8922a);
    color: #fff;
    border: none;
    border-radius: 12px;
    padding: 16px;
    font-size: 16px;
    font-weight: 700;
    cursor: pointer;
    width: 100%;
    transition: opacity .15s, transform .1s;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 52px;
  }
  .renew-pay-btn:hover:not(:disabled) { opacity: .9; transform: translateY(-1px); }
  .renew-pay-btn:disabled { opacity: .7; cursor: not-allowed; }
  .renew-spinner {
    width: 20px; height: 20px;
    border: 3px solid rgba(255,255,255,.3);
    border-top-color: #fff;
    border-radius: 50%;
    animation: spin .7s linear infinite;
  }
  @keyframes spin { to { transform: rotate(360deg); } }
  .renew-secure {
    text-align: center;
    font-size: 12px;
    color: #a0aec0;
    margin: 0;
  }
  .renew-success {
    padding: 32px 28px;
    text-align: center;
  }
  .renew-success-icon {
    width: 64px; height: 64px;
    background: linear-gradient(135deg, #c9a96e, #b8922a);
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 28px;
    color: #fff;
    font-weight: 700;
    margin: 0 auto 20px;
  }
  .renew-success h1 {
    font-size: 22px;
    font-weight: 700;
    color: #1a1a2e;
    margin: 0 0 12px;
  }
  .renew-success p {
    font-size: 14px;
    color: #718096;
    line-height: 1.6;
    margin: 0 0 20px;
  }
  .renew-receipt {
    background: #f7f8fa;
    border-radius: 12px;
    padding: 16px;
    margin-bottom: 16px;
    text-align: left;
  }
  .renew-receipt-row {
    display: flex;
    justify-content: space-between;
    font-size: 13px;
    color: #4a5568;
    padding: 4px 0;
  }
  .renew-receipt-row span:last-child { font-weight: 700; color: #1a1a2e; }
  .renew-footnote { font-size: 12px; color: #a0aec0; margin: 0 !important; }
`;
