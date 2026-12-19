import React, { useCallback, useEffect, useState } from "react";
import { adminApi } from "../../lib/api";
import Spinner from "../../components/ui/Spinner";

const money = (n) =>
  `$${Number(n || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const TYPES = ["all", "deposit", "withdraw", "trade-open", "trade-settle"];
const STATUSES = ["all", "pending", "completed", "failed"];

const typeLabels = {
  all: "All types",
  deposit: "Deposit",
  withdraw: "Withdrawal",
  "trade-open": "Trade opened",
  "trade-settle": "Trade settled",
};

const statusLabels = {
  all: "All statuses",
  pending: "Pending",
  completed: "Completed",
  failed: "Failed",
};

const readable = (value) =>
  String(value || "—")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

const dateLabel = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
};

export default function Transactions() {
  const [rows, setRows] = useState([]);
  const [type, setType] = useState("all");
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await adminApi.transactions({ type, status, limit: 200 });
      const list = Array.isArray(data)
        ? data
        : Array.isArray(data?.rows)
          ? data.rows
          : [];
      setRows(list);
    } catch (e) {
      setError(e.message || "Failed to load transactions");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [type, status]);

  useEffect(() => {
    load();
  }, [load]);

  const credit = async (transaction) => {
    if (!window.confirm(
      `Credit $${Math.abs(transaction.amount).toFixed(2)} for ${transaction.email || transaction.userEmail}?`
    )) return;

    setBusy(transaction.id);
    try {
      await adminApi.creditTx(transaction.id);
      await load();
    } catch (e) {
      alert(e.message || "Failed to credit");
    } finally {
      setBusy(null);
    }
  };

  const approve = async (transaction) => {
    if (!window.confirm(
      `Mark withdrawal of $${Math.abs(transaction.amount).toFixed(2)} as paid?`
    )) return;

    setBusy(transaction.id);
    try {
      await adminApi.approveWithdraw(transaction.id);
      await load();
    } catch (e) {
      alert(e.message || "Failed to approve");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="adm-page adm-transactions">
      <div className="adm-hero adm-hero--compact">
        <div>
          <h1 className="adm-hero__title">Transactions</h1>
          <p className="adm-hero__sub">
            {rows.length.toLocaleString()} records
          </p>
        </div>
        <button
          type="button"
          className="adm-btn adm-tx-refresh"
          onClick={load}
          disabled={loading}
        >
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      <section className="adm-tx-filters">
        <div className="adm-tx-filter">
          <span className="adm-tx-filter__label">Transaction type</span>
          <div className="adm-chips">
            {TYPES.map((value) => (
              <button
                key={value}
                type="button"
                className={`adm-chip ${type === value ? "is-active" : ""}`}
                aria-pressed={type === value}
                onClick={() => setType(value)}
              >
                {typeLabels[value]}
              </button>
            ))}
          </div>
        </div>

        <div className="adm-tx-filter">
          <span className="adm-tx-filter__label">Status</span>
          <div className="adm-chips">
            {STATUSES.map((value) => (
              <button
                key={value}
                type="button"
                className={`adm-chip ${status === value ? "is-active" : ""}`}
                aria-pressed={status === value}
                onClick={() => setStatus(value)}
              >
                {statusLabels[value]}
              </button>
            ))}
          </div>
        </div>
      </section>

      {loading ? (
        <div className="loading">
          <Spinner size="md" tone="muted" />
          <span>Loading transactions…</span>
        </div>
      ) : error ? (
        <div className="adm-state">{error}</div>
      ) : rows.length === 0 ? (
        <div className="adm-tx-empty">
          <strong>No transactions found</strong>
          <span>Try changing the filters.</span>
        </div>
      ) : (
        <section className="adm-tx-ledger">
          <div className="adm-tx-ledger__head">
            <span>Account</span>
            <span>Transaction</span>
            <span className="is-right">Amount</span>
          </div>

          {rows.map((transaction) => (
            <article className="adm-tx-row" key={transaction.id}>
              <div className="adm-tx-row__identity">
                <strong>
                  {transaction.email || transaction.userEmail || "Unknown account"}
                </strong>
                <span>Ref. {String(transaction.id || "—").slice(-10)}</span>
              </div>

              <div className="adm-tx-row__details">
                <span className="adm-tx-type">
                  {typeLabels[transaction.type] || readable(transaction.type)}
                </span>
                <span className={`adm-tx-status is-${String(transaction.status || "").toLowerCase()}`}>
                  {readable(transaction.status)}
                </span>
                <span className="adm-tx-method">
                  {readable(transaction.method)}
                </span>
                <time>{dateLabel(transaction.at)}</time>
              </div>

              <div className="adm-tx-row__amount">
                <strong className={Number(transaction.amount) >= 0 ? "is-pos" : "is-neg"}>
                  {Number(transaction.amount) >= 0 ? "+" : "−"}
                  {money(Math.abs(Number(transaction.amount || 0)))}
                </strong>

                {transaction.status === "pending" && (
                  <div className="adm-tx-row__actions">
                    {transaction.type === "deposit" && (
                      <button
                        type="button"
                        className="adm-btn adm-btn--ok adm-btn--sm"
                        onClick={() => credit(transaction)}
                        disabled={busy === transaction.id}
                      >
                        {busy === transaction.id ? "Working…" : "Credit deposit"}
                      </button>
                    )}
                    {transaction.type === "withdraw" && (
                      <button
                        type="button"
                        className="adm-btn adm-btn--ok adm-btn--sm"
                        onClick={() => approve(transaction)}
                        disabled={busy === transaction.id}
                      >
                        {busy === transaction.id ? "Working…" : "Mark as paid"}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
