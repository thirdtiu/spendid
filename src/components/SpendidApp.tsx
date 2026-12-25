"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { noteHint } from "@/lib/defaults";
import { CURRENCIES, formatMoney } from "@/lib/money";
import { shiftAnchor, todayIso, type Period } from "@/lib/periods";
import type { AppState, Category, Profile, Transaction } from "@/lib/types";

type Tab = "overview" | "activity" | "views" | "settings";

const emptyState: AppState = {
  viewer: { name: "", email: "" },
  profile: null,
  categories: [],
  overview: null,
};

export function SpendidApp() {
  const [tab, setTab] = useState<Tab>("overview");
  const [period, setPeriod] = useState<Period>("month");
  const [anchor, setAnchor] = useState(todayIso());
  const [state, setState] = useState<AppState>(emptyState);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (nextPeriod: Period, nextAnchor: string) => {
    setError("");
    const params = new URLSearchParams({
      period: nextPeriod,
      anchor: nextAnchor,
      month: todayIso(),
    });
    const response = await fetch(`/api/state?${params}`, { cache: "no-store" });
    const data = (await response.json().catch(() => null)) as (AppState & { error?: string }) | null;
    if (!response.ok || !data) {
      throw new Error(data?.error ?? "Could not load Spendid.");
    }
    setState(data);
  }, []);

  useEffect(() => {
    const nextPeriod = tab === "views" ? period : "month";
    const nextAnchor = tab === "views" ? anchor : todayIso();
    load(nextPeriod, nextAnchor)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load Spendid."))
      .finally(() => setLoading(false));
  }, [anchor, load, period, tab]);

  async function refresh() {
    const nextPeriod = tab === "views" ? period : "month";
    const nextAnchor = tab === "views" ? anchor : todayIso();
    await load(nextPeriod, nextAnchor);
  }

  if (loading) {
    return (
      <main className="shell">
        <p className="muted">Opening Spendid…</p>
      </main>
    );
  }

  if (error && !state.profile && !state.viewer.name) {
    return (
      <main className="shell">
        <h1>Spendid</h1>
        <p className="banner warn">{error}</p>
      </main>
    );
  }

  if (!state.profile) {
    return (
      <SetupScreen
        viewerName={state.viewer.name}
        saving={saving}
        error={error}
        onSave={async (profile) => {
          setSaving(true);
          setError("");
          try {
            const response = await fetch("/api/profile", {
              method: "PUT",
              headers: { "content-type": "application/json" },
              body: JSON.stringify(profile),
            });
            const data = (await response.json().catch(() => null)) as { error?: string } | null;
            if (!response.ok) throw new Error(data?.error ?? "Could not save your profile.");
            await refresh();
          } catch (err) {
            setError(err instanceof Error ? err.message : "Could not save your profile.");
          } finally {
            setSaving(false);
          }
        }}
      />
    );
  }

  const profile = state.profile;
  const overview = state.overview;

  return (
    <div className="app">
      <header className="topbar">
        <div>
          <p className="eyebrow">Spendid</p>
          <h1>{profile.displayName}</h1>
        </div>
        <nav className="tabs" aria-label="Main">
          {(["overview", "activity", "views", "settings"] as Tab[]).map((item) => (
            <button
              key={item}
              className={tab === item ? "tab active" : "tab"}
              onClick={() => setTab(item)}
              type="button"
            >
              {item}
            </button>
          ))}
        </nav>
      </header>

      {error ? <p className="banner warn">{error}</p> : null}
      {notice ? <p className="banner quiet">{notice}</p> : null}

      {tab === "overview" && overview ? (
        <OverviewPanel
          profile={profile}
          overview={overview}
          onAdd={() => setTab("activity")}
        />
      ) : null}

      {tab === "activity" ? (
        <ActivityPanel
          profile={profile}
          categories={state.categories}
          transactions={overview?.transactions ?? []}
          saving={saving}
          onAdd={async (payload) => {
            setSaving(true);
            setError("");
            setNotice("");
            try {
              const response = await fetch("/api/transactions", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify(payload),
              });
              const data = (await response.json().catch(() => null)) as {
                error?: string;
                slack?: string;
              } | null;
              if (!response.ok) throw new Error(data?.error ?? "Could not save that entry.");
              await refresh();
              if (data?.slack === "failed") {
                setNotice("Saved. Slack notification did not send.");
              }
            } catch (err) {
              setError(err instanceof Error ? err.message : "Could not save that entry.");
              throw err;
            } finally {
              setSaving(false);
            }
          }}
          onDelete={async (id) => {
            setError("");
            const response = await fetch(`/api/transactions/${id}`, { method: "DELETE" });
            const data = (await response.json().catch(() => null)) as { error?: string } | null;
            if (!response.ok) {
              setError(data?.error ?? "Could not delete that entry.");
              return;
            }
            await refresh();
          }}
        />
      ) : null}

      {tab === "views" && overview ? (
        <ViewsPanel
          profile={profile}
          overview={overview}
          period={period}
          onPeriod={async (next) => {
            setPeriod(next);
            setAnchor(todayIso());
          }}
          onShift={async (direction) => {
            setAnchor(shiftAnchor(period, anchor, direction));
          }}
        />
      ) : null}

      {tab === "settings" ? (
        <SettingsPanel
          profile={profile}
          categories={state.categories}
          saving={saving}
          onSaveProfile={async (next) => {
            setSaving(true);
            setError("");
            try {
              const response = await fetch("/api/profile", {
                method: "PUT",
                headers: { "content-type": "application/json" },
                body: JSON.stringify(next),
              });
              const data = (await response.json().catch(() => null)) as { error?: string } | null;
              if (!response.ok) throw new Error(data?.error ?? "Could not save settings.");
              await refresh();
            } catch (err) {
              setError(err instanceof Error ? err.message : "Could not save settings.");
            } finally {
              setSaving(false);
            }
          }}
          onAddCategory={async (name) => {
            setSaving(true);
            setError("");
            try {
              const response = await fetch("/api/categories", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ name }),
              });
              const data = (await response.json().catch(() => null)) as { error?: string } | null;
              if (!response.ok) throw new Error(data?.error ?? "Could not add that category.");
              await refresh();
            } catch (err) {
              setError(err instanceof Error ? err.message : "Could not add that category.");
              throw err;
            } finally {
              setSaving(false);
            }
          }}
        />
      ) : null}
    </div>
  );
}

function SetupScreen({
  viewerName,
  saving,
  error,
  onSave,
}: {
  viewerName: string;
  saving: boolean;
  error: string;
  onSave: (profile: Profile) => Promise<void>;
}) {
  const [displayName, setDisplayName] = useState(viewerName || "");
  const [monthlyIncome, setMonthlyIncome] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [threshold, setThreshold] = useState("70");

  async function submit(event: FormEvent) {
    event.preventDefault();
    await onSave({
      displayName,
      monthlyIncome: Number(monthlyIncome),
      currency,
      spendingThresholdPercent: Number(threshold),
    });
  }

  return (
    <main className="shell setup">
      <p className="eyebrow">Spendid</p>
      <h1>Set up your budget</h1>
      <p className="lede">
        Tell Spendid who you are, what you earn each month, and which currency to use. You can change
        the currency later.
      </p>
      {error ? <p className="banner warn">{error}</p> : null}
      <form className="card form" onSubmit={submit}>
        <label>
          Name
          <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} required maxLength={80} />
        </label>
        <label>
          Monthly income
          <input
            inputMode="decimal"
            value={monthlyIncome}
            onChange={(e) => setMonthlyIncome(e.target.value)}
            required
            placeholder="0.00"
          />
        </label>
        <label>
          Currency
          <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
            {CURRENCIES.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
        </label>
        <label>
          Warn when monthly spending reaches this percent of income
          <input
            inputMode="decimal"
            value={threshold}
            onChange={(e) => setThreshold(e.target.value)}
            required
          />
        </label>
        <button className="primary" disabled={saving} type="submit">
          {saving ? "Saving…" : "Start tracking"}
        </button>
      </form>
    </main>
  );
}

function OverviewPanel({
  profile,
  overview,
  onAdd,
}: {
  profile: Profile;
  overview: NonNullable<AppState["overview"]>;
  onAdd: () => void;
}) {
  const spentShare =
    profile.monthlyIncome > 0 ? Math.min(100, (overview.monthSpending / profile.monthlyIncome) * 100) : 0;
  const remainingIncome = profile.monthlyIncome - overview.monthSpending;

  return (
    <section className="stack">
      {overview.overThreshold ? (
        <p className="banner warn" role="alert">
          Spending is too high: this month you have spent {formatMoney(overview.monthSpending, profile.currency)},
          which is at or above {overview.thresholdPercent}% of your monthly income
          ({formatMoney(overview.thresholdAmount, profile.currency)}).
        </p>
      ) : (
        <p className="banner ok">
          {formatMoney(Math.max(0, overview.remainingToThreshold), profile.currency)} left before the{" "}
          {overview.thresholdPercent}% warning.
        </p>
      )}

      <div className="metrics">
        <article className="card metric">
          <p className="muted">Spent this month</p>
          <strong>{formatMoney(overview.monthSpending, profile.currency)}</strong>
        </article>
        <article className="card metric">
          <p className="muted">Monthly income</p>
          <strong>{formatMoney(profile.monthlyIncome, profile.currency)}</strong>
        </article>
        <article className="card metric">
          <p className="muted">Left from income</p>
          <strong>{formatMoney(remainingIncome, profile.currency)}</strong>
        </article>
        <article className="card metric">
          <p className="muted">Logged incoming</p>
          <strong>{formatMoney(overview.monthIncome, profile.currency)}</strong>
        </article>
      </div>

      <article className="card">
        <div className="row spread">
          <h2>This month against income</h2>
          <span>{spentShare.toFixed(0)}%</span>
        </div>
        <div className="meter" aria-hidden="true">
          <span style={{ width: `${spentShare}%` }} className={overview.overThreshold ? "hot" : ""} />
          <i style={{ left: `${Math.min(100, overview.thresholdPercent)}%` }} />
        </div>
        <p className="muted">
          Warning line at {overview.thresholdPercent}% · {formatMoney(overview.thresholdAmount, profile.currency)}
        </p>
      </article>

      <article className="card">
        <div className="row spread">
          <h2>Spending by category</h2>
          <button className="ghost" type="button" onClick={onAdd}>
            Log money
          </button>
        </div>
        <CategoryBars items={overview.byCategory} currency={profile.currency} />
      </article>

      <article className="card">
        <h2>Recent this month</h2>
        <TransactionList transactions={overview.transactions.slice(0, 8)} currency={profile.currency} />
      </article>
    </section>
  );
}

function ActivityPanel({
  profile,
  categories,
  transactions,
  saving,
  onAdd,
  onDelete,
}: {
  profile: Profile;
  categories: Category[];
  transactions: Transaction[];
  saving: boolean;
  onAdd: (payload: Record<string, string>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [kind, setKind] = useState<"spending" | "income">("spending");
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [note, setNote] = useState("");
  const [occurredOn, setOccurredOn] = useState(todayIso());
  const selected = categories.find((category) => category.id === categoryId);

  useEffect(() => {
    if (!categoryId && categories[0]) setCategoryId(categories[0].id);
  }, [categories, categoryId]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      await onAdd({
        kind,
        amount,
        categoryId,
        note,
        occurredOn,
      });
      setAmount("");
      setNote("");
    } catch {
      // Parent already shows the error.
    }
  }

  return (
    <section className="stack">
      <form className="card form" onSubmit={submit}>
        <h2>Log money</h2>
        <div className="segmented">
          <button
            type="button"
            className={kind === "spending" ? "active" : ""}
            onClick={() => setKind("spending")}
          >
            Spending
          </button>
          <button
            type="button"
            className={kind === "income" ? "active" : ""}
            onClick={() => setKind("income")}
          >
            Incoming
          </button>
        </div>
        <label>
          Amount
          <input
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
            placeholder="0.00"
          />
        </label>
        {kind === "spending" ? (
          <label>
            Category
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} required>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <label>
          Note
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={200}
            placeholder={kind === "spending" ? noteHint(selected?.name ?? "") : "Where it came from"}
          />
        </label>
        <label>
          Date
          <input type="date" value={occurredOn} onChange={(e) => setOccurredOn(e.target.value)} required />
        </label>
        <button className="primary" disabled={saving} type="submit">
          {saving ? "Saving…" : kind === "spending" ? "Add spending" : "Add incoming money"}
        </button>
      </form>

      <article className="card">
        <h2>This month</h2>
        <TransactionList
          transactions={transactions}
          currency={profile.currency}
          onDelete={onDelete}
        />
      </article>
    </section>
  );
}

function ViewsPanel({
  profile,
  overview,
  period,
  onPeriod,
  onShift,
}: {
  profile: Profile;
  overview: NonNullable<AppState["overview"]>;
  period: Period;
  onPeriod: (period: Period) => Promise<void>;
  onShift: (direction: -1 | 1) => Promise<void>;
}) {
  return (
    <section className="stack">
      <div className="segmented">
        {(["week", "month", "year"] as Period[]).map((item) => (
          <button
            key={item}
            type="button"
            className={period === item ? "active" : ""}
            onClick={() => onPeriod(item)}
          >
            {item}
          </button>
        ))}
      </div>
      <div className="row spread">
        <button className="ghost" type="button" onClick={() => onShift(-1)}>
          Previous
        </button>
        <h2>{overview.label}</h2>
        <button className="ghost" type="button" onClick={() => onShift(1)}>
          Next
        </button>
      </div>
      <div className="metrics">
        <article className="card metric">
          <p className="muted">Spending</p>
          <strong>{formatMoney(overview.spendingTotal, profile.currency)}</strong>
        </article>
        <article className="card metric">
          <p className="muted">Incoming</p>
          <strong>{formatMoney(overview.incomeTotal, profile.currency)}</strong>
        </article>
      </div>
      <article className="card">
        <h2>By category</h2>
        <CategoryBars items={overview.byCategory} currency={profile.currency} />
      </article>
      <article className="card">
        <h2>Entries</h2>
        <TransactionList transactions={overview.transactions} currency={profile.currency} />
      </article>
    </section>
  );
}

function SettingsPanel({
  profile,
  categories,
  saving,
  onSaveProfile,
  onAddCategory,
}: {
  profile: Profile;
  categories: Category[];
  saving: boolean;
  onSaveProfile: (profile: Profile) => Promise<void>;
  onAddCategory: (name: string) => Promise<void>;
}) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [monthlyIncome, setMonthlyIncome] = useState(String(profile.monthlyIncome));
  const [currency, setCurrency] = useState(profile.currency);
  const [threshold, setThreshold] = useState(String(profile.spendingThresholdPercent));
  const [categoryName, setCategoryName] = useState("");

  useEffect(() => {
    setDisplayName(profile.displayName);
    setMonthlyIncome(String(profile.monthlyIncome));
    setCurrency(profile.currency);
    setThreshold(String(profile.spendingThresholdPercent));
  }, [profile]);

  async function save(event: FormEvent) {
    event.preventDefault();
    await onSaveProfile({
      displayName,
      monthlyIncome: Number(monthlyIncome),
      currency,
      spendingThresholdPercent: Number(threshold),
    });
  }

  async function addCategory(event: FormEvent) {
    event.preventDefault();
    try {
      await onAddCategory(categoryName);
      setCategoryName("");
    } catch {
      // Parent already shows the error.
    }
  }

  return (
    <section className="stack">
      <form className="card form" onSubmit={save}>
        <h2>Profile and budget</h2>
        <label>
          Name
          <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} required maxLength={80} />
        </label>
        <label>
          Monthly income
          <input
            inputMode="decimal"
            value={monthlyIncome}
            onChange={(e) => setMonthlyIncome(e.target.value)}
            required
          />
        </label>
        <label>
          Currency
          <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
            {CURRENCIES.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
        </label>
        <p className="muted">Changing currency reformats amounts. It does not convert past entries.</p>
        <label>
          Warn when monthly spending reaches this percent of income
          <input
            inputMode="decimal"
            value={threshold}
            onChange={(e) => setThreshold(e.target.value)}
            required
          />
        </label>
        <button className="primary" disabled={saving} type="submit">
          {saving ? "Saving…" : "Save settings"}
        </button>
      </form>

      <form className="card form" onSubmit={addCategory}>
        <h2>Categories</h2>
        <ul className="chips">
          {categories.map((category) => (
            <li key={category.id}>{category.name}</li>
          ))}
        </ul>
        <label>
          Add a category
          <input
            value={categoryName}
            onChange={(e) => setCategoryName(e.target.value)}
            maxLength={40}
            required
            placeholder="Pets, travel, subscriptions…"
          />
        </label>
        <button className="primary" disabled={saving} type="submit">
          Add category
        </button>
      </form>
    </section>
  );
}

function CategoryBars({
  items,
  currency,
}: {
  items: { id: string; name: string; total: number }[];
  currency: string;
}) {
  const max = useMemo(() => Math.max(0, ...items.map((item) => item.total)), [items]);
  if (items.length === 0) return <p className="muted">No spending in this period yet.</p>;
  return (
    <ul className="bars">
      {items.map((item) => (
        <li key={item.id}>
          <div className="row spread">
            <span>{item.name}</span>
            <strong>{formatMoney(item.total, currency)}</strong>
          </div>
          <div className="meter thin">
            <span style={{ width: `${max === 0 ? 0 : (item.total / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function TransactionList({
  transactions,
  currency,
  onDelete,
}: {
  transactions: Transaction[];
  currency: string;
  onDelete?: (id: string) => Promise<void>;
}) {
  if (transactions.length === 0) return <p className="muted">Nothing logged yet.</p>;
  return (
    <ul className="ledger">
      {transactions.map((tx) => (
        <li key={tx.id}>
          <div>
            <strong>{tx.kind === "spending" ? tx.categoryName : "Incoming"}</strong>
            <p className="muted">
              {tx.occurredOn}
              {tx.note ? ` · ${tx.note}` : ""}
            </p>
          </div>
          <div className="row">
            <span className={tx.kind === "income" ? "income" : ""}>
              {tx.kind === "income" ? "+" : "−"}
              {formatMoney(tx.amount, currency)}
            </span>
            {onDelete ? (
              <button className="ghost" type="button" onClick={() => onDelete(tx.id)}>
                Delete
              </button>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}
