import React, { useEffect, useRef, useState } from "react";
import { LuChevronDown, LuCheck } from "react-icons/lu";

export default function MarketSelect({ markets, current, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const onDoc = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("touchstart", onDoc);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("touchstart", onDoc);
    };
  }, [open]);

  if (!current) return null;

  return (
    <div className="market-select" ref={ref}>
      <button
        className={`chart__market ${open ? "is-open" : ""}`}
        onClick={() => setOpen((v) => !v)}
        type="button"
      >
        <span className="market-select__current-name">{current.name}</span>
        <LuChevronDown className={`chart__market-caret ${open ? "is-rotated" : ""}`} />
      </button>

      {open && (
        <div className="market-select__menu">
          {markets.map((m) => (
            <button
              key={m.id}
              className={`market-select__item ${m.id === current.id ? "is-active" : ""}`}
              onClick={() => { onChange(m); setOpen(false); }}
            >
              <span className="market-select__name">{m.name}</span>
              <span className="market-select__sym">{m.symbol}</span>
              {m.id === current.id && <LuCheck className="market-select__check" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
