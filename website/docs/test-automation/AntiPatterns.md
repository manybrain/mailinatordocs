---
id: anti-patterns
title: Test Automation Anti-Patterns
---

Do not sign in to the Mailinator website, scrape inbox pages, or refresh them to wait for email in an automated test. Use your browser automation to exercise your application. Retrieve test email from your private Mailinator domain using the API or an SDK.

## Why website automation breaks

Scripts that read email through the website depend on a browser session and the page layout. An expired session or a changed inbox page can break the script. Website security rules can also challenge or block automated browsers before they reach the inbox. Your test can fail in any of these cases even when the email arrived.

The API gives your test structured message data and authenticates each request with a [team API token](../api/mailinator-api.info.mdx). In CI, load the token from your CI secret store and make API calls from the test runner.

## Check that an email arrived

1. Trigger your application to send the email to a [unique inbox for the test run](../guides/GoodInboxNames.md) on your private domain.
2. [List inbox messages](../api/list-inbox-messages.api.mdx) until the expected message appears or your test reaches its timeout. If the inbox receives several messages, match the expected one by subject, sender, or a value unique to the test.
3. [Fetch the message by ID](../api/get-inbox-message.api.mdx) and check the content your test depends on, such as the subject or body. If you need a password reset or verification URL, you can [list the links in the message](../api/list-inbox-message-links.api.mdx).

## Check an emailed one-time password (OTP)

Trigger your application's code delivery and use the same API steps to find and fetch the email. Read the code from the message body. If you're testing delivery, check that the email contains a code in the expected format. If you're testing sign-in end to end, enter the retrieved code in your application and verify that sign-in succeeds.

For examples of making Mailinator API calls from a browser test suite, see the [Playwright](./Playwright.md) and [Cypress](./Cypress.md) guides.
