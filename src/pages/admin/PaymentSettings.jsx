import React, { useEffect, useState } from "react";
import { LuCircleCheck, LuTriangleAlert, LuShieldCheck } from "react-icons/lu";
import { adminApi } from "../../lib/api";
import Spinner from "../../components/ui/Spinner";

export default function PaymentSettings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [form, setForm] = useState({
    activeProvider: "pesapal",
    darajaEnvironment: "sandbox",
    transactionType: "CustomerPayBillOnline",
    shortcode: "",
    callbackUrl: "",
    consumerKey: "",
    consumerSecret: "",
    passkey: "",
  });
  const [configured, setConfigured] = useState({});

  useEffect(() => {
    let active = true;
    adminApi.paymentSettings()
      .then((data) => {
        if (!active) return;
        setForm((current) => ({
          ...current,
          activeProvider: data.activeProvider || "pesapal",
          darajaEnvironment: data.darajaEnvironment || "sandbox",
          transactionType: data.transactionType || "CustomerPayBillOnline",
          shortcode: data.shortcode || "",
          callbackUrl: data.callbackUrl || "",
        }));
        setConfigured({
          consumerKey: !!data.consumerKeySet,
          consumerSecret: !!data.consumerSecretSet,
          passkey: !!data.passkeySet,
        });
      })
      .catch((e) => active && setError(e.message || "Could not load payment settings"))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setSaved("");
  };

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSaved("");
    try {
      const payload = { ...form };
      Object.keys(payload).forEach((key) => {
        if (["consumerKey", "consumerSecret", "passkey"].includes(key) && !payload[key].trim()) {
          delete payload[key];
        }
      });
      const data = await adminApi.setPaymentSettings(payload);
      setConfigured({
        consumerKey: !!data.consumerKeySet,
        consumerSecret: !!data.consumerSecretSet,
        passkey: !!data.passkeySet,
      });
      setForm((current) => ({ ...current, consumerKey: "", consumerSecret: "", passkey: "" }));
      setSaved("Payment provider settings saved.");
    } catch (e) {
      setError(e.message || "Could not save payment settings");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="adm-page"><div className="loading"><Spinner size="md" tone="muted" /><span>Loading payment settings…</span></div></div>;

  return (
    <div className="adm-page adm-payment-page">
      <header className="adm-hero adm-hero--compact">
        <div>
          <h1 className="adm-hero__title">Payment providers</h1>
          <p className="adm-hero__sub">Choose how customer deposits are processed.</p>
        </div>
      </header>

      <form className="adm-payment-form" onSubmit={save}>
        <section className="adm-payment-section">
          <div className="adm-payment-heading">
            <h2>Active provider</h2>
            <p>Only one provider can process new deposits at a time.</p>
          </div>
          <div className="adm-payment-options">
            <button type="button" className={form.activeProvider === "pesapal" ? "is-active" : ""} onClick={() => update("activeProvider", "pesapal")}>
              <strong>Pesapal</strong>
              <span>M-Pesa and card payments</span>
              <small>{form.activeProvider === "pesapal" ? "Selected" : "Select provider"}</small>
            </button>
            <button type="button" className={form.activeProvider === "daraja" ? "is-active" : ""} onClick={() => update("activeProvider", "daraja")}>
              <strong>M-Pesa Daraja</strong>
              <span>Direct Safaricom STK Push</span>
              <small>{form.activeProvider === "daraja" ? "Selected" : "Select provider"}</small>
            </button>
          </div>
          <p className="adm-payment-note">
            Daraja mode accepts M-Pesa deposits only. Card deposits are unavailable while Daraja is active.
          </p>
        </section>

        <section className="adm-payment-section">
          <div className="adm-payment-heading">
            <h2>Daraja credentials</h2>
            <p>Credentials are encrypted on the server and never displayed after saving.</p>
          </div>

          <label className="adm-payment-field">
            <span>Environment</span>
            <select value={form.darajaEnvironment} onChange={(e) => update("darajaEnvironment", e.target.value)}>
              <option value="sandbox">Sandbox</option>
              <option value="production">Production</option>
            </select>
          </label>

          <label className="adm-payment-field">
            <span>Account type</span>
            <select value={form.transactionType} onChange={(e) => update("transactionType", e.target.value)}>
              <option value="CustomerPayBillOnline">Paybill</option>
              <option value="CustomerBuyGoodsOnline">Till</option>
            </select>
          </label>

          <label className="adm-payment-field">
            <span>Daraja callback URL</span>
            <input type="url" value={form.callbackUrl} onChange={(e) => update("callbackUrl", e.target.value)} placeholder="https://your-backend-domain/payments/daraja/callback" />
          </label>

          <label className="adm-payment-field">
            <span>Paybill / Till number</span>
            <input value={form.shortcode} onChange={(e) => update("shortcode", e.target.value)} inputMode="numeric" placeholder="Enter shortcode" />
          </label>

          <label className="adm-payment-field">
            <span>Consumer Key {configured.consumerKey && <em>Configured</em>}</span>
            <input type="password" autoComplete="new-password" value={form.consumerKey} onChange={(e) => update("consumerKey", e.target.value)} placeholder={configured.consumerKey ? "Saved securely — leave blank to keep" : "Enter Consumer Key"} />
          </label>

          <label className="adm-payment-field">
            <span>Consumer Secret {configured.consumerSecret && <em>Configured</em>}</span>
            <input type="password" autoComplete="new-password" value={form.consumerSecret} onChange={(e) => update("consumerSecret", e.target.value)} placeholder={configured.consumerSecret ? "Saved securely — leave blank to keep" : "Enter Consumer Secret"} />
          </label>

          <label className="adm-payment-field">
            <span>Lipa Na M-Pesa Passkey {configured.passkey && <em>Configured</em>}</span>
            <input type="password" autoComplete="new-password" value={form.passkey} onChange={(e) => update("passkey", e.target.value)} placeholder={configured.passkey ? "Saved securely — leave blank to keep" : "Enter Passkey"} />
          </label>
        </section>

        <div className="adm-payment-security"><LuShieldCheck /><span>Never share Daraja credentials with customers or put them in frontend environment variables.</span></div>
        {saved && <div className="adm-payment-message is-success"><LuCircleCheck /><span>{saved}</span></div>}
        {error && <div className="adm-payment-message is-error"><LuTriangleAlert /><span>{error}</span></div>}
        <footer className="adm-payment-footer">
          <span>Provider changes apply to new deposits.</span>
          <button type="submit" disabled={saving}>{saving ? "Saving…" : "Save payment settings"}</button>
        </footer>
      </form>
    </div>
  );
}
