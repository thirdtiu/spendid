export const DEFAULT_CATEGORIES = [
  "Food",
  "Groceries",
  "Housing",
  "Transport",
  "Bills",
  "Health",
  "Shopping",
  "Entertainment",
  "Education",
  "Personal care",
  "Gifts",
  "Other",
] as const;

export const CATEGORY_NOTE_HINTS: Record<string, string> = {
  Food: "What food?",
  Groceries: "What did you buy?",
  Housing: "Rent, repair, or other housing cost",
  Transport: "Ride, fuel, or fare",
  Bills: "Which bill?",
  Health: "Clinic, medicine, or other",
  Shopping: "What did you buy?",
  Entertainment: "What was it?",
  Education: "Course, books, or fees",
  "Personal care": "What was it?",
  Gifts: "Who was it for?",
  Other: "Add a short note",
};

export function noteHint(categoryName: string): string {
  return CATEGORY_NOTE_HINTS[categoryName] ?? "Add a short note";
}
