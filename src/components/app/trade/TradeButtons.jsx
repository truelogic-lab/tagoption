import React from "react";
import { LuRefreshCw } from "react-icons/lu";

function fmtCountdown(seconds) {
  if (seconds == null || seconds <= 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export default function TradeButtons({
  category = "evenodd",
  selectedDigit = 7,
  onDigitChange,
  onPlace,
  disabled,
  runState,
  activeSide,
  lastResult,
  secondsLeft,
}) {
  const isStarting = runState === "starting";
  const isRunning = runState === "running";
  const isStopping = runState === "stopping";
  const isMatches = category === "matches";

  const contracts = isMatches
    ? [`Matches ${selectedDigit}`, `Differs ${selectedDigit}`]
    : ["Even", "Odd"];

  return (
    <>
      {isMatches && (
        <div className="digit-contract">
          <div className="digit-contract__label">Select a digit</div>
          <div className="digit-contract__grid">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => (
              <button
                type="button"
                key={digit}
                className={selectedDigit === digit ? "is-selected" : ""}
                onClick={() => onDigitChange(digit)}
                disabled={!!activeSide || disabled}
                aria-pressed={selectedDigit === digit}
              >
                {digit}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="actions">
        {contracts.map((side, index) => {
          const isThis = activeSide === side;
          const isOther = activeSide && !isThis;
          const colour = index === 0 ? "green" : "red";

          if (isThis && (isStarting || isRunning || isStopping)) {
            return (
              <button
                key={side}
                className={\`actions__btn actions__btn--\${colour} is-stop\`}
                disabled
              >
                {isStarting && (
                  <span className="actions__name">
                    <LuRefreshCw className="actions__spin" /> Starting…
                  </span>
                )}
                {isStopping && (
                  <span className="actions__name">
                    <LuRefreshCw className="actions__spin" /> Stopping…
                  </span>
                )}
                {isRunning && (
                  <span className="actions__countdown">{fmtCountdown(secondsLeft)}</span>
                )}
              </button>
            );
          }

          if (isThis && lastResult) {
            const won = lastResult.result === "won";
            return (
              <button
                key={side}
                className={\`actions__btn actions__btn--\${colour} is-result \${won ? "is-win" : "is-loss"}\`}
                disabled
              >
                <span className="actions__name">
                  {won ? \`+$\${lastResult.amount.toFixed(2)}\` : \`-$\${lastResult.amount.toFixed(2)}\`}
                </span>
              </button>
            );
          }

          return (
            <button
              key={side}
              className={\`actions__btn actions__btn--\${colour} \${isOther ? "is-dim" : ""}\`}
              onClick={() => onPlace(side)}
              disabled={disabled || !!activeSide}
            >
              <span className="actions__name">{side}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}
