import React, { useEffect, useState } from "react";
import { LuCircleCheck, LuTriangleAlert } from "react-icons/lu";
import { adminApi } from "../../lib/api";
import Spinner from "../../components/ui/Spinner";

export default function Config() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [form, setForm] = useState({
    winRate: "",
    payoutMult: "",
    manualTradeMs: "",
  });

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const config = await adminApi.config();
        if (!active) return;

        setForm({
          winRate: String(config.winRate ?? ""),
          payoutMult: String(config.payoutMultiplier ?? ""),
          manualTradeMs: String(config.manualTradeMs ?? ""),
        });
      } catch (e) {
        if (active) setError(e.message || "Failed to load configuration");
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const update = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setSaved("");
  };

  const winRate = Number(form.winRate);
  const payout = Number(form.payoutMult);

  const validWinRate =
    form.winRate !== "" && Number.isFinite(winRate) && winRate >= 0 && winRate <= 1;

  const validPayout =
    form.payoutMult !== "" && Number.isFinite(payout) && payout >= 0 && payout <= 5;

  const edge = validWinRate && validPayout
    ? 1 - winRate - winRate * payout
    : null;

  const save = async (event) => {
    event.preventDefault();
    setError("");
    setSaved("");

    if (!validWinRate || !validPayout) {
      setError("Enter a valid win rate and payout multiplier.");
      return;
    }

    setSaving(true);

    try {
      await adminApi.setConfig({
        winRate,
        payoutMult: payout,
      });
      setSaved("Configuration saved. It applies to the next trade.");
    } catch (e) {
      setError(e.message || "Failed to save configuration");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="adm-page">
        <div className="loading">
          <Spinner size="md" tone="muted" />
          <span>Loading configuration…</span>
        </div>
      </div>
    );
  }

  return (
    <div className="adm-page adm-config-page">
      <header className="adm-hero adm-hero--compact">
        <div>
          <h1 className="adm-hero__title">Configuration</h1>
          <p className="adm-hero__sub">
            Manage platform trading parameters.
          </p>
        </div>
      </header>

      <form className="adm-config-form" onSubmit={save}>
        <section className="adm-config-section">
          <div className="adm-config-section__heading">
            <div>
              <h2>Trading parameters</h2>
              <p>These values are used by the settlement engine.</p>
            </div>
          </div>

          <div className="adm-config-field">
            <div className="adm-config-field__info">
              <label htmlFor="config-win-rate">Win rate</label>
              <p>Probability of a trade being settled as a win.</p>
            </div>
            <div className="adm-config-field__control">
              <div className="adm-config-input">
                <input
                  id="config-win-rate"
                  type="number"
                  min="0"
                  max="1"
                  step="0.01"
                  value={form.winRate}
                  onChange={(e) => update("winRate", e.target.value)}
                  required
                />
                <span>0–1</span>
              </div>
              <small>
                {validWinRate
                  ? `${(winRate * 100).toFixed(1)}% win probability`
                  : "Enter a value between 0 and 1"}
              </small>
            </div>
          </div>

          <div className="adm-config-field">
            <div className="adm-config-field__info">
              <label htmlFor="config-payout">Payout multiplier</label>
              <p>Multiplier applied to the stake when a trade wins.</p>
            </div>
            <div className="adm-config-field__control">
              <div className="adm-config-input">
                <input
                  id="config-payout"
                  type="number"
                  min="0"
                  max="5"
                  step="0.001"
                  value={form.payoutMult}
                  onChange={(e) => update("payoutMult", e.target.value)}
                  required
                />
                <span>x</span>
              </div>
              <small>
                {validPayout
                  ? `${(payout * 100).toFixed(1)}% of stake`
                  : "Enter a value between 0 and 5"}
              </small>
            </div>
          </div>

          <div className="adm-config-field">
            <div className="adm-config-field__info">
              <label htmlFor="config-window">Manual trade window</label>
              <p>Time allowed for manual trade execution.</p>
            </div>
            <div className="adm-config-field__control">
              <div className="adm-config-input is-readonly">
                <input
                  id="config-window"
                  type="number"
                  value={form.manualTradeMs}
                  readOnly
                />
                <span>ms</span>
              </div>
              <small>Managed through MANUAL_TRADE_MS on Render.</small>
            </div>
          </div>
        </section>

        <section className="adm-config-summary">
          <div>
            <span className="adm-config-summary__label">Calculated house edge</span>
            <strong className={edge !== null && edge >= 0 ? "is-pos" : "is-neg"}>
              {edge !== null ? `${(edge * 100).toFixed(2)}%` : "—"}
            </strong>
          </div>
          <p>
            Calculated from the current win rate and payout multiplier.
            Review changes carefully before saving.
          </p>
        </section>

        {saved && (
          <div className="adm-config-message is-success" role="status">
            <LuCircleCheck />
            <span>{saved}</span>
          </div>
        )}

        {error && (
          <div className="adm-config-message is-error" role="alert">
            <LuTriangleAlert />
            <span>{error}</span>
          </div>
        )}

        <footer className="adm-config-footer">
          <span>Changes take effect on the next trade placed.</span>
          <button type="submit" disabled={saving}>
            {saving ? "Saving…" : "Save changes"}
          </button>
        </footer>
      </form>
    </div>
  );
}
