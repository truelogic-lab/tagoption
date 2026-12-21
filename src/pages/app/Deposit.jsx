import React, { useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
  LuSmartphone, LuCreditCard, LuCoins, LuExternalLink, LuTriangleAlert,
} from "react-icons/lu";
import { paymentsApi } from "../../lib/api";
import { useFx } from "../../lib/useFx";

const MIN_USD = 1;
const QUICK_AMOUNTS = [5, 10, 25, 50, 100];

/**
 * Card deposits go through Pesapal's hosted page — raw card details never
 * touch this app. USDT is disabled until a TRC20 deposit flow exists.
 */
const METHODS = [
  { id: "mpesa", label: "M-Pesa", desc: "Pay with your M-Pesa number",      tone: "green", Icon: LuSmartphone, enabled: true  },
  { id: "card",  label: "Card",   desc: "Visa or Mastercard", tone: "blue",  Icon: LuCreditCard, enabled: true  },
  { id: "usdt",  label: "USDT",   desc: "Crypto wallet",      tone: "green", Icon: LuCoins,      enabled: false },
];


export default function Deposit() {
  const { store } = useOutletContext();
  const { rate, toKes } = useFx();

  const [methodId, setMethodId] = useState("mpesa");
  const [amount, setAmount] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [activeProvider, setActiveProvider] = useState("pesapal");
  const [pendingTracking, setPendingTracking] = useState("");
  const [paymentMessage, setPaymentMessage] = useState("");
  const [slideProgress, setSlideProgress] = useState(0);
  const [slideDragging, setSlideDragging] = useState(false);

  const updateSlide = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const travel = Math.max(1, rect.width - 58);
    const progress = Math.max(0, Math.min(1, (event.clientX - rect.left - 29) / travel));
    setSlideProgress(progress);
    return progress;
  };

  const finishSlide = (event) => {
    if (!slideDragging) return;
    const progress = updateSlide(event);
    setSlideDragging(false);
    if (progress >= 0.92 && canSubmit) {
      setSlideProgress(1);
      submit({ preventDefault() {} });
    } else {
      setSlideProgress(0);
    }
  };

  // A redirect to Pesapal followed by a browser back does not remount this
  // component — bfcache restores it with whatever state was last rendered,
  // including `loading: true`. Without this listener the button stays stuck
  // on "Opening secure checkout…" forever.
  useEffect(() => {
    const onPageShow = (e) => {
      if (e.persisted) {
        setLoading(false);
        setError("");
      }
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  useEffect(() => {
    let alive = true;
    paymentsApi.provider()
      .then((data) => {
        if (alive) {
          const selected = data?.provider === "daraja" ? "daraja" : "pesapal";
          setActiveProvider(selected);
          if (selected === "daraja") setMethodId("mpesa");
        }
      })
      .catch(() => {
        if (alive) setError("Could not load payment options. Refresh and try again.");
      });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!pendingTracking) return;
    let alive = true;
    let timer;
    let attempts = 0;
    const maxAttempts = 30;

    const check = async () => {
      if (!alive) return;

      if (attempts >= maxAttempts) {
        setPaymentMessage(
          "Payment is still pending. Check your M-Pesa messages and wallet history before trying again."
        );
        setPendingTracking("");
        setLoading(false);
        return;
      }

      attempts += 1;

      try {
        const result = await paymentsApi.status(pendingTracking);
        if (!alive) return;

        if (result?.status === "completed") {
          setPaymentMessage("Payment received. Your wallet balance has been updated.");
          setPendingTracking("");
          setLoading(false);
        } else if (result?.status === "failed" || result?.status === "reversed") {
          setError("The M-Pesa payment was not completed. You can try again.");
          setPendingTracking("");
          setLoading(false);
        } else {
          timer = setTimeout(check, 4000);
        }
      } catch {
        if (alive) timer = setTimeout(check, 6000);
      }
    };

    check();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [pendingTracking]);

  const method = METHODS.find((m) => m.id === methodId);
  const amountNum = Number(amount) || 0;
  const kesAmount = useMemo(() => toKes(amountNum), [amountNum, toKes]);
  const showKes = amountNum >= MIN_USD;

  const phoneValid = method.id !== "mpesa" || /^\+?[0-9\s-]{9,}$/.test(phone.trim());
  const canSubmit = !loading && showKes && phoneValid && method.enabled && !(activeProvider === "daraja" && method.id === "card");

  const submit = async (e) => {
    e.preventDefault();
    setError("");

    if (!amountNum || amountNum < MIN_USD) { setError(`Minimum deposit is $${MIN_USD}`); return; }
    if (!phoneValid) { setError("Enter a valid M-Pesa phone number"); return; }

    setLoading(true);

    // If the redirect never happens — Pesapal is slow, the network stalls, the
    // user cancels the browser prompt — the button must come back. This timer
    // resets loading after 45s regardless of what the network does.
    const safety = setTimeout(() => {
      setLoading(false);
      setError("The payment window is taking longer than expected. Try again.");
    }, 45000);

    try {
      const res = await paymentsApi.startDeposit({
        amount: amountNum,
        method: method.label,
        phone: method.id === "mpesa" ? phone.trim() : undefined,
        currency: "KES",
      });
      clearTimeout(safety);

      if (res?.provider === "daraja") {
        if (!res?.orderTrackingId) throw new Error("M-Pesa checkout reference was not returned");
        setPendingTracking(res.orderTrackingId);
        setPaymentMessage("A payment request has been sent to your phone. Enter your M-Pesa PIN to approve it.");
        return;
      }

      const url = res?.redirectUrl || res?.redirect_url;
      if (!url) throw new Error("Payment provider did not return a redirect URL");
      window.location.href = url;
    } catch (err) {
      clearTimeout(safety);
      setError(err?.message || "Could not start the payment");
      setLoading(false);
    }
  };

  return (
    <div className="deposit">
      <header className="deposit__head">
        <h1 className="deposit__title">Add funds</h1>
        <p className="deposit__intro">Choose a payment method and enter how much you want to add.</p>
        <p className="deposit__balance">
          Available balance <strong>${Number(store.balance || 0).toFixed(2)}</strong>
        </p>
      </header>

      <form className="deposit__card" onSubmit={submit}>
        <section className="deposit__section">
          <label className="deposit__label">How would you like to pay?</label>
          <div className="deposit__methods">
            {METHODS.filter((m) => !(activeProvider === "daraja" && m.id === "card")).map(({ id, label, desc, tone, Icon, enabled }) => {
              const active = methodId === id;
              return (
                <button
                  type="button"
                  key={id}
                  className={`deposit__method deposit__method--${tone} ${active ? "is-active" : ""} ${!enabled ? "is-disabled" : ""}`}
                  onClick={() => enabled && setMethodId(id)}
                  aria-pressed={active}
                  disabled={!enabled}
                >
                  
                  <strong>{label}</strong>
                  <em>{enabled ? desc : "Coming soon"}</em>
                </button>
              );
            })}
          </div>
        </section>

        <section className="deposit__section">
          <label className="deposit__label" htmlFor="deposit-amount">How much would you like to add? (USD)</label>

          <div className="deposit__amount">
            <span className="deposit__amount-cur">$</span>
            <input
              id="deposit-amount"
              type="number"
              inputMode="decimal"
              min={MIN_USD}
              step="0.01"
              placeholder="Enter amount"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              autoFocus
              required
            />
          </div>

          <div className="deposit__chips">
            {QUICK_AMOUNTS.map((v) => (
              <button
                type="button"
                key={v}
                className={`deposit__chip ${amountNum === v ? "is-active" : ""}`}
                onClick={() => setAmount(String(v))}
              >
                ${v}
              </button>
            ))}
          </div>

          {showKes && (
            <div className="deposit__kes">
              You will pay <strong>KSh {kesAmount.toLocaleString()}</strong>
              <span>Exchange rate: 1 USD = {rate.toFixed(2)} KES</span>
            </div>
          )}
        </section>

        {method.id === "mpesa" && (
          <section className="deposit__section">
            <label className="deposit__label" htmlFor="deposit-phone">Your M-Pesa number</label>
            <input
              id="deposit-phone"
              className="deposit__input"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="e.g. 0712 345 678"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
          </section>
        )}

        {paymentMessage && (
          <div className="deposit__kes" role="status">{paymentMessage}</div>
        )}

        {error && (
          <div className="deposit__error" role="alert">
            <LuTriangleAlert size={16} strokeWidth={2} />
            <span>{error}</span>
          </div>
        )}

        <button
          type="button"
          className={`deposit__submit deposit__slide ${paymentMessage.startsWith("Payment received.") ? "is-paid" : ""}`}
          disabled={!canSubmit}
          style={{ "--slide-progress": slideProgress }}
          onPointerDown={(event) => {
            if (!canSubmit) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            setSlideDragging(true);
            updateSlide(event);
          }}
          onPointerMove={(event) => {
            if (slideDragging) updateSlide(event);
          }}
          onPointerUp={finishSlide}
          onPointerCancel={() => {
            setSlideDragging(false);
            setSlideProgress(0);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowRight" && canSubmit) {
              event.preventDefault();
              setSlideProgress((value) => {
                const next = Math.min(1, value + 0.2);
                if (next >= 1) submit({ preventDefault() {} });
                return next;
              });
            }
            if (event.key === "Escape") setSlideProgress(0);
          }}
          aria-label="Slide to pay"
        >
          <span className="deposit__slide-fill" />
          <span className="deposit__slide-label">
            {paymentMessage.startsWith("Payment received.")
              ? `✓ Paid · $${amountNum.toFixed(2)}`
              : loading
                ? (pendingTracking ? "Waiting for M-Pesa confirmation…" : "Preparing payment…")
                : "Slide to Pay"}
          </span>
          {!loading && !paymentMessage.startsWith("Payment received.") && (
            <span className="deposit__slide-knob">›</span>
          )}
        </button>
      </form>

    </div>
  );
}
