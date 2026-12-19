import React, { useEffect, useRef, useState } from "react";
import {
  LuCircleCheck,
  LuTriangleAlert,
  LuImage,
  LuGlobe,
  LuMail,
  LuUpload,
  LuTrash2,
  LuType,
} from "react-icons/lu";
import { adminApi } from "../../lib/api";
import { setSiteConfig } from "../../lib/siteConfig";
import Spinner from "../../components/ui/Spinner";

const MAX_BYTES = 300 * 1024;

function readFileAsDataUri(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsDataURL(file);
  });
}

async function pickImage(file) {
  if (!file) throw new Error("No file selected");
  if (!file.type.startsWith("image/")) {
    throw new Error("File must be an image");
  }
  if (file.size > MAX_BYTES) {
    throw new Error("Image must be under 300 KB");
  }
  return readFileAsDataUri(file);
}

export default function Settings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [uploadError, setUploadError] = useState("");

  const [name, setName] = useState("");
  const [logoData, setLogoData] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [faviconData, setFaviconData] = useState("");
  const [faviconUrl, setFaviconUrl] = useState("");
  const [supportEmail, setSupportEmail] = useState("");

  const logoInput = useRef(null);
  const faviconInput = useRef(null);

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const config = await adminApi.siteConfig();

        if (!active) return;

        setName(config.name || "");
        setLogoData(config.logoData || "");
        setLogoUrl(config.logoUrl || "");
        setFaviconData(config.faviconData || "");
        setFaviconUrl(config.faviconUrl || "");
        setSupportEmail(config.supportEmail || "");
      } catch (e) {
        if (active) setError(e.message || "Failed to load settings");
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const handleUpload = async (file, which) => {
    setUploadError("");
    setSaved("");

    try {
      const data = await pickImage(file);

      if (which === "logo") {
        setLogoData(data);
        setLogoUrl("");
      } else {
        setFaviconData(data);
        setFaviconUrl("");
      }
    } catch (e) {
      setUploadError(e.message || "Upload failed");
    }
  };

  const clearImage = (which) => {
    setSaved("");

    if (which === "logo") {
      setLogoData("");
      setLogoUrl("");
      if (logoInput.current) logoInput.current.value = "";
    } else {
      setFaviconData("");
      setFaviconUrl("");
      if (faviconInput.current) faviconInput.current.value = "";
    }
  };

  const save = async (event) => {
    event.preventDefault();
    setError("");
    setUploadError("");
    setSaved("");
    setSaving(true);

    try {
      const result = await adminApi.setSiteConfig({
        name,
        logoData,
        logoUrl,
        faviconData,
        faviconUrl,
        supportEmail,
      });

      setSiteConfig(result);
      window.dispatchEvent(new Event("tagoption:site-config"));
      setSaved("Settings saved. Your branding is now live.");
    } catch (e) {
      setError(e.message || "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="adm-page">
        <div className="loading">
          <Spinner size="md" tone="muted" />
          <span>Loading settings…</span>
        </div>
      </div>
    );
  }

  const currentLogo = logoData || logoUrl;
  const currentFavicon = faviconData || faviconUrl;
  const initial = (name?.[0] || "T").toUpperCase();

  return (
    <div className="adm-page adm-settings-page">
      <header className="adm-hero adm-hero--compact">
        <div>
          <h1 className="adm-hero__title">Settings</h1>
          <p className="adm-hero__sub">
            Manage your site's identity and contact information.
          </p>
        </div>
      </header>

      <form className="adm-settings-form" onSubmit={save}>
        <section className="adm-settings-section">
          <div className="adm-settings-section__heading">
            <div>
              <h2><LuImage /> Site logo</h2>
              <p>The main logo displayed throughout the platform.</p>
            </div>
          </div>

          <div className="adm-settings-brand-row">
            <div className="adm-settings-preview">
              {currentLogo ? (
                <img src={currentLogo} alt="Current site logo" />
              ) : (
                <span>{initial}</span>
              )}
            </div>

            <div className="adm-settings-upload-info">
              <strong>{currentLogo ? "Logo selected" : "No logo selected"}</strong>
              <span>PNG or SVG · Maximum 300 KB</span>

              <div className="adm-settings-actions">
                <input
                  ref={logoInput}
                  type="file"
                  accept="image/*"
                  id="logo-upload"
                  hidden
                  onChange={(e) => handleUpload(e.target.files?.[0], "logo")}
                />

                <button
                  type="button"
                  className="adm-settings-secondary"
                  onClick={() => logoInput.current?.click()}
                >
                  <LuUpload /> Choose image
                </button>

                {currentLogo && (
                  <button
                    type="button"
                    className="adm-settings-remove"
                    onClick={() => clearImage("logo")}
                  >
                    <LuTrash2 /> Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="adm-settings-field">
            <label htmlFor="settings-logo-url">Image URL</label>
            <input
              id="settings-logo-url"
              type="url"
              value={logoUrl}
              onChange={(e) => {
                setLogoUrl(e.target.value);
                if (e.target.value) setLogoData("");
                setSaved("");
              }}
              placeholder="https://example.com/logo.png"
            />
            <small>Alternatively, use an image hosted at a public URL.</small>
          </div>
        </section>

        <section className="adm-settings-section">
          <div className="adm-settings-section__heading">
            <div>
              <h2><LuGlobe /> Favicon</h2>
              <p>The small icon displayed in the browser tab.</p>
            </div>
          </div>

          <div className="adm-settings-brand-row">
            <div className="adm-settings-preview adm-settings-preview--small">
              {currentFavicon ? (
                <img src={currentFavicon} alt="Current favicon" />
              ) : (
                <span>{initial}</span>
              )}
            </div>

            <div className="adm-settings-upload-info">
              <strong>{currentFavicon ? "Favicon selected" : "No favicon selected"}</strong>
              <span>Square image · PNG recommended</span>

              <div className="adm-settings-actions">
                <input
                  ref={faviconInput}
                  type="file"
                  accept="image/*"
                  id="favicon-upload"
                  hidden
                  onChange={(e) => handleUpload(e.target.files?.[0], "favicon")}
                />

                <button
                  type="button"
                  className="adm-settings-secondary"
                  onClick={() => faviconInput.current?.click()}
                >
                  <LuUpload /> Choose favicon
                </button>

                {currentFavicon && (
                  <button
                    type="button"
                    className="adm-settings-remove"
                    onClick={() => clearImage("favicon")}
                  >
                    <LuTrash2 /> Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="adm-settings-field">
            <label htmlFor="settings-favicon-url">Favicon URL</label>
            <input
              id="settings-favicon-url"
              type="url"
              value={faviconUrl}
              onChange={(e) => {
                setFaviconUrl(e.target.value);
                if (e.target.value) setFaviconData("");
                setSaved("");
              }}
              placeholder="https://example.com/favicon.png"
            />
          </div>
        </section>

        <section className="adm-settings-section">
          <div className="adm-settings-section__heading">
            <div>
              <h2><LuType /> Site information</h2>
              <p>Control the name and public support contact.</p>
            </div>
          </div>

          <div className="adm-settings-field">
            <label htmlFor="settings-name">Site name</label>
            <input
              id="settings-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setSaved("");
              }}
              placeholder="TagOption"
              maxLength={60}
            />
            <small>Displayed in headers, authentication pages, and the browser tab.</small>
          </div>

          <div className="adm-settings-field">
            <label htmlFor="settings-support-email">
              <LuMail /> Support email
            </label>
            <input
              id="settings-support-email"
              type="email"
              value={supportEmail}
              onChange={(e) => {
                setSupportEmail(e.target.value);
                setSaved("");
              }}
              placeholder="support@example.com"
              maxLength={254}
            />
          </div>
        </section>

        {uploadError && (
          <div className="adm-settings-message is-error" role="alert">
            <LuTriangleAlert />
            <span>{uploadError}</span>
          </div>
        )}

        {error && (
          <div className="adm-settings-message is-error" role="alert">
            <LuTriangleAlert />
            <span>{error}</span>
          </div>
        )}

        {saved && (
          <div className="adm-settings-message is-success" role="status">
            <LuCircleCheck />
            <span>{saved}</span>
          </div>
        )}

        <footer className="adm-settings-footer">
          <span>Changes are applied across the site after saving.</span>
          <button type="submit" disabled={saving}>
            {saving ? "Saving…" : "Save settings"}
          </button>
        </footer>
      </form>
    </div>
  );
}
