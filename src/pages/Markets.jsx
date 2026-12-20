import React, { useEffect, useState } from "react";
import PageShell from "../components/layout/PageShell";
import Reveal from "../components/ui/Reveal";
import { isLive, tradeApi } from "../lib/api";

const symbols = {
  R_10: "V10",
  R_25: "V25",
  R_50: "V50",
  R_75: "V75",
  R_100: "V100",
  BOOM500: "B500",
  BOOM1K: "B1000",
  CRASH500: "C500",
  CRASH1K: "C1000",
  STEP: "STEP",
  RB100: "RB100",
  RB200: "RB200",
  JD10: "J10",
  JD25: "J25",
  JD50: "J50",
};

export default function Markets() {
  const [markets, setMarkets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isLive()) {
      setError("Live market data is not currently configured.");
      setLoading(false);
      return;
    }

    let cancelled = false;

    const loadMarkets = async () => {
      try {
        const data = await tradeApi.markets();

        if (!cancelled) {
          setMarkets(Array.isArray(data) ? data : []);
          setError("");
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to retrieve market data. Please try again.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadMarkets();
    const timer = setInterval(loadMarkets, 3000);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  return (
    <PageShell
      eyebrow="Markets"
      title="Available Markets"
      lead="View available trading instruments and monitor their latest market prices."
    >
      <section className="page__section">
        <div className="container">
          <div className="page__section-head">
            <h2 className="page__section-title">Live Market Overview</h2>
            <p className="page__section-sub">
              Market data is updated automatically to reflect the latest available prices.
            </p>
          </div>

          {error && (
            <p className="page__section-sub" role="alert">
              {error}
            </p>
          )}

          {loading && (
            <p className="page__section-sub">Retrieving market data...</p>
          )}

          {!loading && !error && markets.length === 0 && (
            <p className="page__section-sub">No market data is currently available.</p>
          )}

          {markets.length > 0 && (
            <Reveal className="table table--markets">
              <div className="table__row table__head">
                <span>Instrument</span>
                <span>Price</span>
                <span>Price Change</span>
                <span>Market Code</span>
              </div>

              {markets.map((market) => {
                const change = Number(market.change ?? 0);
                const price = Number(market.price);
                const up = change >= 0;

                return (
                  <div className="table__row" key={market.id}>
                    <span className="table__name">{market.name}</span>

                    <span className="table__value">
                      {Number.isFinite(price)
                        ? price.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 4,
                          })
                        : "—"}
                    </span>

                    <span className={`table__delta table__delta--${up ? "up" : "down"}`}>
                      {up ? "+" : ""}
                      {change.toFixed(2)}%
                    </span>

                    <span className="table__sym">
                      {symbols[market.id] || market.id}
                    </span>
                  </div>
                );
              })}
            </Reveal>
          )}
        </div>
      </section>
    </PageShell>
  );
}
