import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LuSearch, LuShieldAlert } from "react-icons/lu";
import { adminApi } from "../../lib/api";
import Spinner from "../../components/ui/Spinner";
import AdjustModal from "../../components/admin/AdjustModal";

const money = (n) =>
  `$${Number(n || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export default function Users() {
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async (q = "") => {
    setLoading(true);
    setError("");

    try {
      const data = await adminApi.users(q ? { q } : {});
      const list = Array.isArray(data)
        ? data
        : Array.isArray(data?.rows)
          ? data.rows
          : [];

      setRows(list);
    } catch (e) {
      setError(e.message || "Failed to load users");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const applyAdjust = async ({ amount, reason }) => {
    if (!editing) return;

    setBusy(true);
    try {
      await adminApi.adjust(editing.id, amount, reason);
      setEditing(null);
      await load(query);
    } catch (e) {
      alert(e.message || "Failed to adjust");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="adm-page adm-users-page">
      <div className="adm-hero adm-hero--compact">
        <div>
          <h1 className="adm-hero__title">Users</h1>
          <p className="adm-hero__sub">
            {rows.length.toLocaleString()} accounts
          </p>
        </div>
      </div>

      <form
        className="adm-searchbar adm-users-search"
        onSubmit={(e) => {
          e.preventDefault();
          load(query);
        }}
      >
        <LuSearch />
        <input
          type="text"
          placeholder="Search users by name, email or ID"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {query && (
          <button
            type="button"
            className="adm-users-clear"
            onClick={() => {
              setQuery("");
              load("");
            }}
          >
            Clear
          </button>
        )}
        <button type="submit">Search</button>
      </form>

      {loading ? (
        <div className="loading">
          <Spinner size="md" tone="muted" />
          <span>Loading users…</span>
        </div>
      ) : error ? (
        <div className="adm-state">{error}</div>
      ) : (
        <div className="adm-users-table-wrap">
          <table className="adm-users-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Email</th>
                <th className="is-numeric">Balance</th>
                <th>Account</th>
                <th className="is-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan="5" className="adm-users-empty">
                    No users found.
                  </td>
                </tr>
              ) : (
                rows.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <button
                        type="button"
                        className="adm-users-name"
                        onClick={() => navigate(`/admin/users/${u.id}`)}
                      >
                        {u.name || "Unnamed user"}
                      </button>
                      <span className="adm-users-id">{u.id}</span>
                    </td>
                    <td className="adm-users-email">{u.email || "—"}</td>
                    <td className="is-numeric adm-users-balance">
                      {money(u.balance)}
                    </td>
                    <td>
                      {u.winRateOverride != null ? (
                        <span className="adm-users-flag">
                          <LuShieldAlert />
                          Custom settings
                        </span>
                      ) : (
                        <span className="adm-users-normal">Standard</span>
                      )}
                    </td>
                    <td className="is-actions">
                      <button
                        type="button"
                        className="adm-users-adjust"
                        onClick={() => setEditing(u)}
                      >
                        Adjust balance
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      <AdjustModal
        open={!!editing}
        user={editing}
        busy={busy}
        onClose={() => !busy && setEditing(null)}
        onConfirm={applyAdjust}
      />
    </div>
  );
}
