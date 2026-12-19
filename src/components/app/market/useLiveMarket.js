import { useEffect, useState } from "react";
import { isLive, tradeApi } from "../../../lib/api";

export function useLiveMarket({
  marketId = "R_10",
  basePrice = 9532.87,
  windowSize = 80,
  interval = 900,
} = {}) {
  const [data, setData] = useState({
    marketId: null,
    price: basePrice,
    change: 0,
    lastDigit: 0,
    history: [],
    error: null,
  });

  useEffect(() => {
    let active = true;

    setData({
      marketId,
      price: Number(basePrice),
      change: 0,
      lastDigit: 0,
      history: [],
      error: null,
    });

    if (!isLive()) return () => { active = false; };

    async function poll() {
      try {
        const tick = await tradeApi.price(marketId);
        if (!active || !tick || !Array.isArray(tick.history)) return;

        const history = tick.history
          .map(Number)
          .filter(Number.isFinite)
          .slice(-320);

        setData({
          marketId,
          price: Number(tick.price),
          change: Number(tick.change),
          lastDigit: Number(tick.lastDigit),
          history,
          error: null,
        });
      } catch (error) {
        if (active) {
          setData((previous) => ({
            ...previous,
            error: error.message || "Failed to load market price",
          }));
        }
      }
    }

    poll();
    const timer = setInterval(poll, interval);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [marketId, basePrice, interval]);

  const current = data.marketId === marketId
    ? data
    : {
        price: Number(basePrice),
        change: 0,
        lastDigit: 0,
        history: [],
        error: null,
      };

  return {
    price: current.price,
    change: current.change,
    lastDigit: current.lastDigit,
    series: current.history.slice(-windowSize),
    error: current.error,
  };
}

export function useDigitDistribution(recentDigits = []) {
  const [dist, setDist] = useState(() =>
    Array.from({ length: 10 }, () => 10)
  );

  useEffect(() => {
    if (!recentDigits.length) return;

    const counts = Array(10).fill(0);

    for (const digit of recentDigits) {
      if (Number.isInteger(digit) && digit >= 0 && digit <= 9) {
        counts[digit] += 1;
      }
    }

    const total = recentDigits.length;
    setDist(counts.map((count) => (count / total) * 100));
  }, [recentDigits]);

  return dist;
}
