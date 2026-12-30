---
id: anti-patterns
title: Test Automation Anti-Patterns
---

Use the Mailinator API to read email in automated tests. Keep Mailinator website logins and inbox scraping out of your test flow.

## Why website checks are slow and brittle

A browser check spends time signing in, loading pages, and waiting for the inbox to render after each refresh. An expired session, a changed inbox layout, or a Cloudflare challenge can stop your test before it reads an email that has already arrived.

API calls take browser sign-in and page loads out of the email check. Your test runner can fetch the matching message by ID as soon as it appears in the inbox response, then check documented fields like the subject and body. That makes the email check faster and removes its dependence on the inbox page layout.

## Use the API in your test flow

| Test | Website anti-pattern | API workflow |
| --- | --- | --- |
| Emailed one-time password (OTP) | Request a code from your app → sign in to Mailinator → open the email and copy the code | Request a code from your app → fetch the email and read the code → verify your app accepts it |
| Email delivery and content | Trigger an email → open the Mailinator inbox → refresh until the email appears → open it and check the content | Trigger an email → poll the inbox for the expected message → fetch it and check the subject or body |

Use a [team API token](../api/mailinator-api.info.mdx) from your test runner. Send each test run's email to a [unique inbox](../guides/GoodInboxNames.md) on your private domain. [Poll the inbox](../api/list-inbox-messages.api.mdx) with a timeout. When the expected email appears, [fetch the message by ID](../api/get-inbox-message.api.mdx).
