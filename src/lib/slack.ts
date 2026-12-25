import { formatMoney } from "./money";
import type { Transaction } from "./store";

export type SlackNotifyResult = "skipped" | "sent" | "failed";

const SLACK_TIMEOUT_MS = 4000;

export async function notifySlackTransaction(
  transaction: Transaction,
  currency: string,
): Promise<SlackNotifyResult> {
  const webhookUrl = process.env.SLACK_WEBHOOK_URL?.trim() ?? "";
  if (!webhookUrl) return "skipped";
  if (!isAllowedWebhookUrl(webhookUrl)) return "failed";

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: formatSlackMessage(transaction, currency) }),
      signal: AbortSignal.timeout(SLACK_TIMEOUT_MS),
    });
    return response.ok ? "sent" : "failed";
  } catch {
    return "failed";
  }
}

export function formatSlackMessage(transaction: Transaction, currency: string): string {
  const type = transaction.kind === "spending" ? "Spending" : "Incoming money";
  const lines = [
    `Spendid logged ${type.toLowerCase()}`,
    `Type: ${type}`,
    `Amount: ${formatMoney(transaction.amount, currency)}`,
    `Currency: ${currency}`,
  ];
  if (transaction.categoryName) {
    lines.push(`Category: ${escapeSlack(transaction.categoryName)}`);
  }
  if (transaction.note) {
    lines.push(`Note: ${escapeSlack(transaction.note)}`);
  }
  lines.push(`Date: ${transaction.occurredOn}`);
  return lines.join("\n");
}

function isAllowedWebhookUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.username || url.password) return false;
  if (url.protocol === "https:" && (url.hostname === "hooks.slack.com" || url.hostname === "hooks.slack-gov.com")) {
    return url.pathname.length > 1;
  }
  if (process.env.NODE_ENV !== "production" && url.protocol === "http:") {
    return url.hostname === "127.0.0.1" || url.hostname === "localhost";
  }
  return false;
}

function escapeSlack(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}
