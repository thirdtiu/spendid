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
  period: "week" | "month" | "year";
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

export type AppState = {
  viewer: { name: string; email: string };
  profile: Profile | null;
  categories: Category[];
  overview: Overview | null;
};
