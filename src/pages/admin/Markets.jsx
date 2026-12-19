import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  LuSearch, LuCircleCheck, LuCircleX, LuPencil, LuX,
  LuRefreshCw, LuChartNoAxesColumnIncreasing,
} from "react-icons/lu";
import { adminApi } from "../../lib/api";
import Spinner from "../../components/ui/Spinner";

export default function Markets() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: "", base: "", sortOrder: "" });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true);
    setError("");
    try {
      const data = await adminApi.markets();
      setRows(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(e.message || "Failed to load markets.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggle = async (market) => {
    setBusy(market.id);
    setNotice("");
    try {
      await adminApi.toggleMarket(market.id, !market.enabled);
      setNotice(`${market.name} ${market.enabled ? "disabled" : "enabled"}.`);
      await load(false);
    } catch (e) {
      setError(e.message || "Could not update market status.");
    } finally {
      setBusy(null);
    }
  };

  const openEdit = (market) => {
    setEditing(market);
    setForm({
      name: market.name ?? "",
      base: String(market.base ?? ""),
      sortOrder: String(market.sortOrder ?? ""),
    });
    setError("");
    setNotice("");
  };

  const closeEdit = () => {
    if (!saving) setEditing(null);
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    if (!editing || saving) return;

    const base = Number(form.base);
    const sortOrder = Number(form.sortOrder);

    if (!form.name.trim() || !Number.isFinite(base) || !Number.isInteger(sortOrder)) {
      setError("Enter a valid name, base price and whole-number sort order.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      await adminApi.editMarket(editing.id, {
        name: form.name.trim(),
        base,
        sortOrder,
      });
      setEditing(null);
      setNotice("Market updated successfully.");
      await load(false);
    } catch (e) {
      setError(e.message || "Failed to save market.");
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((market) =>
      String(market.id ?? "").toLowerCase().includes(q) ||
      String(market.name ?? "").toLowerCase().includes(q)
    );
  }, [rows, query]);

  const enabledCount = rows.filter((market) => market.enabled).length;
  const disabledCount = rows.length - enabledCount;

  return (
    <div className="adm-page adm-markets-page">
      <header className="adm-hero adm-hero--compact">
        <div>
          <h1 className="adm-hero__title">Markets</h1>
          <p className="adm-hero__sub">
            Manage market availability and pricing.
          </p>
        </div>
        <button
          type="button"
          className="adm-market-refresh"
          onClick={() => load()}
          disabled={loading}
          aria-label="Refresh markets"
        >
          <LuRefreshCw className={loading ? "is-spinning" : ""} />
          Refresh
        </button>
      </header>

      <div className="adm-market-overview">
        <div>
          <span>Total markets</span>
          <strong>{rows.length}</strong>
        </div>
        <div>
          <span>Enabled</span>
          <strong className="is-enabled">{enabledCount}</strong>
        </div>
        <div>
          <span>Disabled</span>
          <strong>{disabledCount}</strong>
        </div>
      </div>

      <div className="adm-market-toolbar">
        <div className="adm-market-search">
          <LuSearch />
          <input
            type="search"
            placeholder="Search by market name or ID"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} aria-label="Clear search">
              <LuX />
            </button>
          )}
        </div>
        <span className="adm-market-count">
          {filtered.length} {filtered.length === 1 ? "market" : "markets"}
        </span>
      </div>

      {notice && (
        <div className="adm-market-notice is-success">
          <LuCircleCheck />
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice("")} aria-label="Dismiss">
            <LuX />
          </button>
        </div>
      )}

      {error && !editing && (
        <div className="adm-market-notice is-error">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")} aria-label="Dismiss">
            <LuX />
          </button>
        </div>
      )}

      {loading ? (
        <div className="adm-market-loading">
          <Spinner size="md" tone="muted" />
          <span>Loading markets…</span>
        </div>
      ) : error && rows.length === 0 ? (
        <div className="adm-market-empty">
          <strong>Markets could not be loaded</strong>
          <span>{error}</span>
          <button type="button" onClick={() => load()}>Try again</button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="adm-market-empty">
          <LuChartNoAxesColumnIncreasing />
          <strong>No markets found</strong>
          <span>Try another name or market ID.</span>
        </div>
      ) : (
        <section className="adm-market-list" aria-label="Market list">
          <div className="adm-market-list__head">
            <span>Market</span>
            <span>Live price</span>
            <span>Change</span>
            <span>Base price</span>
            <span>Status</span>
            <span className="is-right">Actions</span>
          </div>

          {filtered.map((market) => (
            <article className="adm-market-row" key={market.id}>
              <div className="adm-market-identity">
                <strong>{market.name}</strong>
                <span>{market.id}</span>
              </div>

              <div className="adm-market-cell" data-label="Live price">
                <strong className="adm-market-price">
                  {Number(market.livePrice ?? 0).toFixed(2)}
                </strong>
              </div>

              <div className="adm-market-cell" data-label="Change">
                <strong className={Number(market.change ?? 0) >= 0 ? "is-pos" : "is-neg"}>
                  {Number(market.change ?? 0) >= 0 ? "+" : ""}
                  {Number(market.change ?? 0).toFixed(2)}%
                </strong>
              </div>

              <div className="adm-market-cell" data-label="Base price">
                <strong>{market.base}</strong>
              </div>

              <div className="adm-market-cell" data-label="Status">
                <span className={`adm-market-status ${market.enabled ? "is-enabled" : "is-disabled"}`}>
                  <i />
                  {market.enabled ? "Enabled" : "Disabled"}
                </span>
              </div>

              <div className="adm-market-actions">
                <button
                  type="button"
                  className="adm-market-action"
                  onClick={() => openEdit(market)}
                  aria-label={`Edit ${market.name}`}
                  title="Edit market"
                >
                  <LuPencil />
                </button>
                <button
                  type="button"
                  className={`adm-market-toggle ${market.enabled ? "is-disable" : "is-enable"}`}
                  onClick={() => toggle(market)}
                  disabled={busy === market.id}
                >
                  {busy === market.id ? (
                    "Updating…"
                  ) : market.enabled ? (
                    <><LuCircleX /> Disable</>
                  ) : (
                    <><LuCircleCheck /> Enable</>
                  )}
                </button>
              </div>
            </article>
          ))}
        </section>
      )}

      {editing && (
        <div className="adm-market-modal-backdrop" onMouseDown={closeEdit}>
          <section
            className="adm-market-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="adm-market-edit-title"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <header className="adm-market-modal__head">
              <div>
                <h2 id="adm-market-edit-title">Edit market</h2>
                <p>{editing.id}</p>
              </div>
              <button type="button" onClick={closeEdit} disabled={saving} aria-label="Close">
                <LuX />
              </button>
            </header>

            <form onSubmit={saveEdit}>
              <label>
                <span>Market name</span>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </label>

              <label>
                <span>Base price</span>
                <input
                  type="number"
                  step="0.01"
                  value={form.base}
                  onChange={(e) => setForm({ ...form, base: e.target.value })}
                  required
                />
              </label>

              <label>
                <span>Sort order</span>
                <input
                  type="number"
                  step="1"
                  value={form.sortOrder}
                  onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
                  required
                />
              </label>

              {error && (
                <div className="adm-market-form-error">{error}</div>
              )}

              <footer>
                <button
                  type="button"
                  className="adm-market-cancel"
                  onClick={closeEdit}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button type="submit" className="adm-market-save" disabled={saving}>
                  {saving ? "Saving…" : "Save changes"}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
