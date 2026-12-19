import React from "react";

export default function TradeResultModal({ trade, onClose }) {
  if (!trade) return null;

  const won = trade.result === "won";
  const amount = won
    ? Number(trade.payout || 0)
    : Number(trade.stake || 0);

  return (
    <div className="trade-result-overlay" role="presentation">
      <section
        className={`trade-result trade-result--${won ? "win" : "loss"}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="trade-result-title"
      >
        <button
          type="button"
          className="trade-result__close"
          onClick={onClose}
          aria-label="Close"
        >
          ×
        </button>

        <div className="trade-result__emoji" aria-hidden="true">
          {won ? "🎁" : "🥺"}
        </div>

        <h2 id="trade-result-title">
          {won ? "Congratulations!" : "Trade Lost"}
        </h2>

        <p className="trade-result__message">
          {won ? "Your trade was successful." : "This trade didn't go your way."}
        </p>

        <div className="trade-result__amount">
          <span>{won ? "Amount won" : "Amount lost"}</span>
          <strong>
            {won ? "+" : "-"}${amount.toFixed(2)}
          </strong>
        </div>

        <div className="trade-result__details">
          <div><span>Market</span><strong>{trade.market || "—"}</strong></div>
          <div><span>Contract</span><strong>{trade.contract || "—"}</strong></div>
          <div><span>Stake</span><strong>${Number(trade.stake || 0).toFixed(2)}</strong></div>
        </div>

        <button type="button" className="trade-result__button" onClick={onClose}>
          Continue
        </button>
      </section>
    </div>
  );
}
