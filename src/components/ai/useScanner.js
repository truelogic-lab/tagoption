import { useCallback, useRef, useState } from "react";
import { tradeApi } from "../../lib/api";

const WINDOW = 60;

function analyse(history) {
  if (!Array.isArray(history) || history.length < WINDOW) return null;

  const prices = history.slice(-WINDOW);
  const digits = prices.map((price) => Math.abs(Math.round(Number(price) * 100)) % 10);

  if (digits.some((digit) => !Number.isFinite(digit))) return null;

  const even = digits.filter((digit) => digit % 2 === 0).length;
  const odd = WINDOW - even;
  const evenRatio = even / WINDOW;

  let streak = 1;
  const streakType = digits[WINDOW - 1] % 2 === 0 ? "Even" : "Odd";

  for (let i = WINDOW - 2; i >= 0; i--) {
    const type = digits[i] % 2 === 0 ? "Even" : "Odd";
    if (type !== streakType) break;
    streak++;
  }

  const deltas = [];
  for (let i = 1; i < prices.length; i++) {
    const previous = Number(prices[i - 1]);
    const current = Number(prices[i]);
    if (previous > 0 && Number.isFinite(current)) {
      deltas.push((current - previous) / previous);
    }
  }

  const mean = deltas.reduce((sum, value) => sum + value, 0) / (deltas.length || 1);
  const variance = deltas.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (deltas.length || 1);
  const volatility = Math.sqrt(variance) * 100;

  const first = Number(prices[0]);
  const last = Number(prices[prices.length - 1]);
  const momentum = first > 0 ? ((last - first) / first) * 100 : 0;

  return {
    evenRatio,
    oddRatio: odd / WINDOW,
    streak,
    streakType,
    volatility,
    momentum,
    sample: WINDOW,
  };
}

function rankMarkets(analyses) {
  return Object.entries(analyses)
    .filter(([, analysis]) => analysis)
    .map(([marketId, analysis]) => ({
      marketId,
      analysis,
      divergence: Math.abs(analysis.evenRatio - 0.5),
    }))
    .sort((a, b) => b.divergence - a.divergence);
}

export function useScanner() {
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [total, setTotal] = useState(0);
  const [currentMarket, setCurrentMarket] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const cancelled = useRef(false);

  const reset = useCallback(() => {
    setProgress(0);
    setTotal(0);
    setResult(null);
    setCurrentMarket(null);
    setError(null);
  }, []);

  const stop = useCallback(() => {
    cancelled.current = true;
    setRunning(false);
    setCurrentMarket(null);
  }, []);

  const start = useCallback(async () => {
    if (running) return;

    cancelled.current = false;
    setRunning(true);
    reset();

    try {
      // Fetch a fresh snapshot directly from the deployed market API.
      const freshMarkets = await tradeApi.markets();

      if (cancelled.current) return;

      const activeMarkets = Array.isArray(freshMarkets)
        ? freshMarkets.filter((market) => market.active === true)
        : [];

      setTotal(activeMarkets.length);

      if (!activeMarkets.length) {
        setError("No active markets are currently available.");
        setRunning(false);
        return;
      }

      const analyses = {};

      // Every market is analysed from the same fresh backend snapshot.
      for (let i = 0; i < activeMarkets.length; i++) {
        if (cancelled.current) return;

        const market = activeMarkets[i];
        setCurrentMarket(market);
        setProgress(i + 1);

        analyses[market.id] = analyse(market.history);

        // Allow the scan progress to render while processing markets.
        await new Promise((resolve) => setTimeout(resolve, 80));
      }

      if (cancelled.current) return;

      const ranked = rankMarkets(analyses);

      if (!ranked.length) {
        setError("Not enough recent market history to complete the scan.");
        setCurrentMarket(null);
        setRunning(false);
        return;
      }

      const best = ranked[0];
      const analysis = best.analysis;
      const market = activeMarkets.find((item) => item.id === best.marketId);

      setResult({
        market,
        signal: analysis.evenRatio > analysis.oddRatio ? "Even" : "Odd",
        evenRatio: analysis.evenRatio,
        oddRatio: analysis.oddRatio,
        streak: analysis.streak,
        streakType: analysis.streakType,
        volatility: analysis.volatility,
        momentum: analysis.momentum,
        sample: analysis.sample,
        alternates: ranked.slice(1, 4).map((item) => ({
          market: activeMarkets.find((m) => m.id === item.marketId),
          analysis: item.analysis,
        })),
      });

      setCurrentMarket(null);
      setRunning(false);
    } catch (err) {
      if (!cancelled.current) {
        setError(err?.message || "Could not retrieve the latest market data.");
        setCurrentMarket(null);
        setRunning(false);
      }
    }
  }, [running, reset]);

  return {
    running,
    progress,
    total,
    currentMarket,
    result,
    error,
    start,
    stop,
    reset,
  };
}
