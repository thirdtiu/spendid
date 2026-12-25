# Spendid

Spendid is a budgeting web app. Sign in with Grok Build, set a monthly income and currency, then log spending and incoming money.

## Use it

1. Open the app and finish account setup: name, monthly income, currency, and the spending warning percent (70% by default).
2. Log spending with a category and an optional note, such as which food or which bill.
3. Log incoming money when extra funds arrive.
4. Check Overview for this month, Activity to add or delete entries, and Views for weekly, monthly, and yearly totals.
5. Change currency, income, the warning percent, or categories in Settings.

When `SLACK_WEBHOOK_URL` is set, Spendid posts a Slack message after each new spending or incoming entry. The message includes type, amount, currency, category and note when present, and date. Saving still succeeds if Slack is unavailable.

Create an incoming webhook in Slack: open https://api.slack.com/apps, create an app from scratch, turn on Incoming Webhooks, add a webhook to the workspace, pick a channel, then store that URL as the app secret `SLACK_WEBHOOK_URL`. Do not commit the webhook URL.

Amounts are stored as entered. Changing currency reformats them; it does not convert past entries.

## Local development

```bash
env -u DATABASE_URL npm run dev
```

Locally the app uses PGlite in `.pglite/` and a simulated viewer named Dev Viewer. That viewer is invented for development. A published private or team app uses Grok Build sign-in and Postgres.

## Stack

TypeScript, React, Next.js, and Postgres.
