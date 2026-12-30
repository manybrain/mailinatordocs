---
id: anti-patterns
title: Test Automation Anti-Patterns
---

There are some common test automation anti-patterns and bad practices we see at Mailinator.

We've outlined a few of those cases here, along with ways to make your tests faster and more reliable.

## Websites are slow and brittle

When your test automation framework drives a browser through a third-party website like Mailinator, you take on maintenance for a site outside your control. At any point, the site might change in ways that break your tests.

1. A page update can break a locator or CSS selector.
2. The site can block your test runner's IP address or change a firewall rule.
3. A page can load slowly enough for the test to time out.
4. The site can add another verification step.

This is why we recommend using browser automation for sites you control.

Every run also spends time signing in, loading pages, and waiting for the inbox to render after each refresh. Those waits vary from run to run. Expired sessions add another sign-in step. Your test can fail at any of these points even when the email has already arrived.

## Use the API in your test flow

Use the Mailinator API to read test email. Your test runner can poll the inbox, fetch the matching message by ID, and check its subject or body. That removes the time spent signing in and rendering pages, along with the selectors and browser sessions you'd otherwise have to maintain.

In our browser checks, all three repeat visits hit Cloudflare verification and timed out after 15 seconds. All three API email checks completed in under 265 ms.

| Approach | Steps | Estimated time |
| --- | --- | --- |
| Public website | Open a public inbox | About **3.5 seconds** (measured) |
| Private website | Sign in and open a private inbox | **5 seconds or more** (estimated) |
| API inbox check | List messages in a private inbox | **109–187 ms** (measured) |
| API email check | List the inbox and fetch a prepared email | **227–265 ms** (measured) |

In Chris Kenst's NetSuite test, the script retrieved a two-factor code through the Mailinator API. By the time NetSuite's security page was ready, the code was already available. The script entered it without an additional wait. That test used a time-based one-time password (TOTP) from [Mailinator Authenticator](../features/Authenticatorinator.md). [Read the NetSuite walkthrough](https://www.kenst.com/building-netsuite-automated-tests-in-english/).

For an emailed one-time password (OTP), have your app send the code, retrieve the email through the API, and enter the code in your app to verify sign-in. For other email checks, trigger the email in your app, retrieve it, and check the subject or body your test depends on.

Use a [team API token](../api/mailinator-api.info.mdx) from your test runner. Send each test run's email to a [unique inbox](../guides/GoodInboxNames.md) on your private domain. [Poll the inbox](../api/list-inbox-messages.api.mdx) with a timeout. When the expected email appears, [fetch the message by ID](../api/get-inbox-message.api.mdx).
