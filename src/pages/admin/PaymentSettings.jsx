import React, { useEffect, useState } from "react";
import {
  LuCircleCheck,
  LuTriangleAlert,
  LuShieldCheck,
  LuCreditCard,
  LuSmartphone,
} from "react-icons/lu";
import { adminApi } from "../../lib/api";
import Spinner from "../../components/ui/Spinner";

const initialForm = {
  activeProvider: "pesapal",
  pesapalEnvironment: "sandbox",
  pesapalConsumerKey: "",
  pesapalConsumerSecret: "",
  pesapalIpnUrl: "",
  pesapalCallbackUrl: "",
  darajaEnvironment: "sandbox",
  transactionType: "CustomerPayBillOnline",
  shortcode: "",
  callbackUrl: "",
  consumerKey: "",
  consumerSecret: "",
  passkey: "",
};

const initialConfigured = {
  pesapalConsumerKey: false,
  pesapalConsumerSecret: false,
  consumerKey: false,
  consumerSecret: false,
  passkey: false,
};

export default function PaymentSettings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [form, setForm] = useState(initialForm);
  const [configured, setConfigured] = useState(initialConfigured);

  useEffect(() => {
    let active = true;

    adminApi.paymentSettings()
      .then((data) => {
        if (!active) return;

        setForm((current) => ({
          ...current,
          activeProvider: data.activeProvider || "pesapal",
          pesapalEnvironment: data.pesapalEnvironment || "sandbox",
          pesapalIpnUrl: data.pesapalIpnUrl || "",
          pesapalCallbackUrl: data.pesapalCallbackUrl || "",
          darajaEnvironment: data.darajaEnvironment || "sandbox",
          transactionType:
            data.transactionType || "CustomerPayBillOnline",
          shortcode: data.shortcode || "",
          callbackUrl: data.callbackUrl || "",
        }));

        setConfigured({
          pesapalConsumerKey: !!data.pesapalConsumerKeySet,
          pesapalConsumerSecret: !!data.pesapalConsumerSecretSet,
          consumerKey: !!data.consumerKeySet,
          consumerSecret: !!data.consumerSecretSet,
          passkey: !!data.passkeySet,
        });
      })
      .catch((e) => {
        if (active) {
          setError(e.message || "Could not load payment settings.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setSaved("");
    setError("");
  };

  const save = async (event) => {
    event.preventDefault();

    setSaving(true);
    setError("");
    setSaved("");

    try {
      const payload = { ...form };

      [
        "pesapalConsumerKey",
        "pesapalConsumerSecret",
        "consumerKey",
        "consumerSecret",
        "passkey",
      ].forEach((key) => {
        if (!payload[key].trim()) {
          delete payload[key];
        }
      });

      const data = await adminApi.setPaymentSettings(payload);

      setConfigured({
        pesapalConsumerKey: !!data.pesapalConsumerKeySet,
        pesapalConsumerSecret: !!data.pesapalConsumerSecretSet,
        consumerKey: !!data.consumerKeySet,
        consumerSecret: !!data.consumerSecretSet,
        passkey: !!data.passkeySet,
      });

      setForm((current) => ({
        ...current,
        pesapalConsumerKey: "",
        pesapalConsumerSecret: "",
        consumerKey: "",
        consumerSecret: "",
        passkey: "",
      }));

      setSaved("Payment settings saved successfully.");
    } catch (e) {
      setError(e.message || "Could not save payment settings.");
    } finally {
      setSaving(false);
    }
  };

  const field = (label, name, options = {}) => (
    <label className="adm-payment-field" key={name}>
      <span>
        {label}
        {options.configured && configured[name] && (
          <em>Configured</em>
        )}
      </span>
      <input
        type={options.type || "text"}
        value={form[name]}
        onChange={(e) => update(name, e.target.value)}
        placeholder={options.placeholder || ""}
        autoComplete={options.secret ? "new-password" : undefined}
        inputMode={options.inputMode}
        required={options.required || false}
      />
    </label>
  );

  const selectField = (label, name, options) => (
    <label className="adm-payment-field" key={name}>
      <span>{label}</span>
      <select
        value={form[name]}
        onChange={(e) => update(name, e.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );

  if (loading) {
    return (
      <div className="adm-page">
        <div className="loading">
          <Spinner size="md" tone="muted" />
          <span>Loading payment settings…</span>
        </div>
      </div>
    );
  }

  return (
    <div className="adm-page adm-payment-page">
      <header className="adm-hero adm-hero--compact">
        <div>
          <h1 className="adm-hero__title">Payment settings</h1>
          <p className="adm-hero__sub">
            Manage the payment provider used to process customer deposits.
          </p>
        </div>
      </header>

      <form className="adm-payment-form" onSubmit={save}>
        <section className="adm-payment-section">
          <div className="adm-payment-heading">
            <h2>Payment provider</h2>
            <p>
              Select which provider should handle new customer deposits.
            </p>
          </div>

          <div className="adm-payment-options">
            <button
              type="button"
              className={
                form.activeProvider === "pesapal" ? "is-active" : ""
              }
              onClick={() => update("activeProvider", "pesapal")}
            >
              <LuCreditCard />
              <strong>Pesapal</strong>
              <span>M-Pesa and card payments</span>
              <small>
                {form.activeProvider === "pesapal"
                  ? "Currently selected"
                  : "Select provider"}
              </small>
            </button>

            <button
              type="button"
              className={
                form.activeProvider === "daraja" ? "is-active" : ""
              }
              onClick={() => update("activeProvider", "daraja")}
            >
              <LuSmartphone />
              <strong>M-Pesa Daraja</strong>
              <span>Direct Safaricom STK Push</span>
              <small>
                {form.activeProvider === "daraja"
                  ? "Currently selected"
                  : "Select provider"}
              </small>
            </button>
          </div>

          <p className="adm-payment-note">
            Only the selected provider processes new deposits. Existing
            transactions are not changed.
          </p>
        </section>

        <section className="adm-payment-section">
          <div className="adm-payment-heading">
            <h2>Pesapal configuration</h2>
            <p>
              Connect your Pesapal account. Your credentials are encrypted
              on the server and are never displayed again.
            </p>
          </div>

          {selectField("Environment", "pesapalEnvironment", [
            { value: "sandbox", label: "Sandbox testing" },
            { value: "production", label: "Production" },
          ])}

          {field("Consumer Key", "pesapalConsumerKey", {
            type: "password",
            secret: true,
            configured: true,
            placeholder: configured.pesapalConsumerKey
              ? "Saved securely — leave blank to keep"
              : "Enter Pesapal Consumer Key",
          })}

          {field("Consumer Secret", "pesapalConsumerSecret", {
            type: "password",
            secret: true,
            configured: true,
            placeholder: configured.pesapalConsumerSecret
              ? "Saved securely — leave blank to keep"
              : "Enter Pesapal Consumer Secret",
          })}

          {field("IPN notification URL", "pesapalIpnUrl", {
            type: "url",
            placeholder: "https://your-domain.com/payments/pesapal/ipn",
          })}

          {field("Callback URL", "pesapalCallbackUrl", {
            type: "url",
            placeholder: "https://your-domain.com/payments/pesapal/callback",
          })}
        </section>

        <section className="adm-payment-section">
          <div className="adm-payment-heading">
            <h2>M-Pesa Daraja configuration</h2>
            <p>
              Connect your Safaricom Daraja application for direct STK Push
              payments.
            </p>
          </div>

          {selectField("Environment", "darajaEnvironment", [
            { value: "sandbox", label: "Sandbox testing" },
            { value: "production", label: "Production" },
          ])}

          {selectField("Account type", "transactionType", [
            {
              value: "CustomerPayBillOnline",
              label: "Paybill",
            },
            {
              value: "CustomerBuyGoodsOnline",
              label: "Buy Goods / Till",
            },
          ])}

          {field("Paybill / Till number", "shortcode", {
            placeholder: "Enter your shortcode",
            inputMode: "numeric",
          })}

          {field("Daraja callback URL", "callbackUrl", {
            type: "url",
            placeholder: "https://your-domain.com/payments/daraja/callback",
          })}

          {field("Consumer Key", "consumerKey", {
            type: "password",
            secret: true,
            configured: true,
            placeholder: configured.consumerKey
              ? "Saved securely — leave blank to keep"
              : "Enter Daraja Consumer Key",
          })}

          {field("Consumer Secret", "consumerSecret", {
            type: "password",
            secret: true,
            configured: true,
            placeholder: configured.consumerSecret
              ? "Saved securely — leave blank to keep"
              : "Enter Daraja Consumer Secret",
          })}

          {field("Lipa Na M-Pesa Passkey", "passkey", {
            type: "password",
            secret: true,
            configured: true,
            placeholder: configured.passkey
              ? "Saved securely — leave blank to keep"
              : "Enter Lipa Na M-Pesa Passkey",
          })}
        </section>

        <div className="adm-payment-security">
          <LuShieldCheck />
          <span>
            Payment credentials are stored encrypted on the backend.
            Never share these credentials or place them in frontend
            environment variables.
          </span>
        </div>

        {saved && (
          <div className="adm-payment-message is-success">
            <LuCircleCheck />
            <span>{saved}</span>
          </div>
        )}

        {error && (
          <div className="adm-payment-message is-error">
            <LuTriangleAlert />
            <span>{error}</span>
          </div>
        )}

        <footer className="adm-payment-footer">
          <span>Changes apply to new deposits.</span>
          <button type="submit" disabled={saving}>
            {saving ? "Saving…" : "Save payment settings"}
          </button>
        </footer>
      </form>
    </div>
  );
}
