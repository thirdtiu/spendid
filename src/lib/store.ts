import { randomUUID } from "node:crypto";
import { sql } from "./db";
import { DEFAULT_CATEGORIES } from "./defaults";
import { asNumber } from "./money";
import { periodRange, type Period } from "./periods";

export type Profile = {
  displayName: string;
  monthlyIncome: number;
  currency: string;
  spendingThresholdPercent: number;
};

export type Category = {
  id: string;
  name: string;
};

export type Transaction = {
  id: string;
  kind: "spending" | "income";
  amount: number;
  categoryId: string | null;
  categoryName: string | null;
  note: string;
  occurredOn: string;
};

export type Overview = {
  period: Period;
  start: string;
  end: string;
  label: string;
  spendingTotal: number;
  incomeTotal: number;
  monthSpending: number;
  monthIncome: number;
  thresholdAmount: number;
  thresholdPercent: number;
  overThreshold: boolean;
  remainingToThreshold: number;
  byCategory: { id: string; name: string; total: number }[];
  transactions: Transaction[];
};

type ProfileRow = {
  display_name: string;
  monthly_income: string | number;
  currency: string;
  spending_threshold_percent: string | number;
};

type CategoryRow = { id: string; name: string };

type TransactionRow = {
  id: string;
  kind: "spending" | "income";
  amount: string | number;
  category_id: string | null;
  category_name: string | null;
  note: string;
  occurred_on: string | Date;
};

export async function getProfile(viewerKey: string): Promise<Profile | null> {
  const rows = await sql<ProfileRow>(
    "select display_name, monthly_income, currency, spending_threshold_percent from profiles where viewer_key = $1",
    [viewerKey],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    displayName: row.display_name,
    monthlyIncome: asNumber(row.monthly_income),
    currency: row.currency.trim(),
    spendingThresholdPercent: asNumber(row.spending_threshold_percent),
  };
}

export async function upsertProfile(
  viewerKey: string,
  profile: Profile,
): Promise<Profile> {
  await sql(
    `insert into profiles (viewer_key, display_name, monthly_income, currency, spending_threshold_percent, updated_at)
     values ($1, $2, $3, $4, $5, now())
     on conflict (viewer_key) do update set
       display_name = excluded.display_name,
       monthly_income = excluded.monthly_income,
       currency = excluded.currency,
       spending_threshold_percent = excluded.spending_threshold_percent,
       updated_at = now()`,
    [
      viewerKey,
      profile.displayName,
      profile.monthlyIncome,
      profile.currency,
      profile.spendingThresholdPercent,
    ],
  );
  await seedDefaultCategories(viewerKey);
  return (await getProfile(viewerKey))!;
}

export async function listCategories(viewerKey: string): Promise<Category[]> {
  return sql<CategoryRow>(
    "select id, name from categories where viewer_key = $1 order by lower(name)",
    [viewerKey],
  );
}

export async function addCategory(viewerKey: string, name: string): Promise<Category | "duplicate"> {
  const existing = await sql<CategoryRow>(
    "select id, name from categories where viewer_key = $1 and lower(name) = lower($2)",
    [viewerKey, name],
  );
  if (existing[0]) return "duplicate";
  const category = { id: randomUUID(), name };
  await sql("insert into categories (id, viewer_key, name) values ($1, $2, $3)", [
    category.id,
    viewerKey,
    name,
  ]);
  return category;
}

export async function getCategory(viewerKey: string, id: string): Promise<Category | null> {
  const rows = await sql<CategoryRow>(
    "select id, name from categories where viewer_key = $1 and id = $2",
    [viewerKey, id],
  );
  return rows[0] ?? null;
}

export async function addTransaction(
  viewerKey: string,
  input: {
    kind: "spending" | "income";
    amount: number;
    categoryId: string | null;
    note: string;
    occurredOn: string;
  },
): Promise<Transaction> {
  const id = randomUUID();
  await sql(
    `insert into transactions (id, viewer_key, kind, amount, category_id, note, occurred_on)
     values ($1, $2, $3, $4, $5, $6, $7)`,
    [id, viewerKey, input.kind, input.amount, input.categoryId, input.note, input.occurredOn],
  );
  return (await getTransaction(viewerKey, id))!;
}

export async function deleteTransaction(viewerKey: string, id: string): Promise<boolean> {
  const rows = await sql<{ id: string }>(
    "delete from transactions where viewer_key = $1 and id = $2 returning id",
    [viewerKey, id],
  );
  return rows.length > 0;
}

export async function getOverview(
  viewerKey: string,
  profile: Profile,
  period: Period,
  anchor: string,
  monthAnchor: string,
): Promise<Overview> {
  const range = periodRange(period, anchor);
  const month = periodRange("month", monthAnchor);
  const transactions = await listTransactions(viewerKey, range.start, range.end);
  const monthRows = await sql<{ spending: string | number; income: string | number }>(
    `select
       coalesce(sum(case when kind = 'spending' then amount else 0 end), 0) as spending,
       coalesce(sum(case when kind = 'income' then amount else 0 end), 0) as income
     from transactions
     where viewer_key = $1 and occurred_on >= $2 and occurred_on <= $3`,
    [viewerKey, month.start, month.end],
  );
  const spendingTotal = sumKind(transactions, "spending");
  const incomeTotal = sumKind(transactions, "income");
  const monthSpending = asNumber(monthRows[0]?.spending);
  const monthIncome = asNumber(monthRows[0]?.income);
  const thresholdAmount = round2((profile.monthlyIncome * profile.spendingThresholdPercent) / 100);
  const byCategoryMap = new Map<string, { id: string; name: string; total: number }>();
  for (const tx of transactions) {
    if (tx.kind !== "spending" || !tx.categoryId || !tx.categoryName) continue;
    const current = byCategoryMap.get(tx.categoryId) ?? {
      id: tx.categoryId,
      name: tx.categoryName,
      total: 0,
    };
    current.total = round2(current.total + tx.amount);
    byCategoryMap.set(tx.categoryId, current);
  }
  return {
    period,
    start: range.start,
    end: range.end,
    label: range.label,
    spendingTotal,
    incomeTotal,
    monthSpending,
    monthIncome,
    thresholdAmount,
    thresholdPercent: profile.spendingThresholdPercent,
    overThreshold: profile.monthlyIncome > 0 && monthSpending >= thresholdAmount,
    remainingToThreshold: round2(thresholdAmount - monthSpending),
    byCategory: [...byCategoryMap.values()].sort((a, b) => b.total - a.total),
    transactions,
  };
}

async function seedDefaultCategories(viewerKey: string): Promise<void> {
  const existing = await listCategories(viewerKey);
  if (existing.length > 0) return;
  for (const name of DEFAULT_CATEGORIES) {
    await sql("insert into categories (id, viewer_key, name) values ($1, $2, $3)", [
      randomUUID(),
      viewerKey,
      name,
    ]);
  }
}

async function listTransactions(viewerKey: string, start: string, end: string): Promise<Transaction[]> {
  const rows = await sql<TransactionRow>(
    `select t.id, t.kind, t.amount, t.category_id, c.name as category_name, t.note, t.occurred_on
     from transactions t
     left join categories c on c.id = t.category_id
     where t.viewer_key = $1 and t.occurred_on >= $2 and t.occurred_on <= $3
     order by t.occurred_on desc, t.created_at desc
     limit 500`,
    [viewerKey, start, end],
  );
  return rows.map(mapTransaction);
}

async function getTransaction(viewerKey: string, id: string): Promise<Transaction | null> {
  const rows = await sql<TransactionRow>(
    `select t.id, t.kind, t.amount, t.category_id, c.name as category_name, t.note, t.occurred_on
     from transactions t
     left join categories c on c.id = t.category_id
     where t.viewer_key = $1 and t.id = $2`,
    [viewerKey, id],
  );
  return rows[0] ? mapTransaction(rows[0]) : null;
}

function mapTransaction(row: TransactionRow): Transaction {
  return {
    id: row.id,
    kind: row.kind,
    amount: asNumber(row.amount),
    categoryId: row.category_id,
    categoryName: row.category_name,
    note: row.note,
    occurredOn: typeof row.occurred_on === "string" ? row.occurred_on.slice(0, 10) : row.occurred_on.toISOString().slice(0, 10),
  };
}

function sumKind(transactions: Transaction[], kind: Transaction["kind"]): number {
  return round2(transactions.filter((tx) => tx.kind === kind).reduce((sum, tx) => sum + tx.amount, 0));
}

function round2(amount: number): number {
  return Math.round(amount * 100) / 100;
}
