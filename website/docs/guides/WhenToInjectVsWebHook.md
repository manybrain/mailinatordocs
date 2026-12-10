---
id: injectVSwebhook
title: Injection vs Webhook
---

## When to Inject a Message vs use a Webhook

Mailinator offers a lot of solutions for automated testing, but choosing between [Injecting a Message](/documentation/docs/guides/inject-message) and Webhooks (Incoming) usually boils down to whether you are simulating an external sender or controlling the data flow yourself.

### Webhooks:
Use incoming webhooks when your application or a third-party service can POST messages in Mailinator's [webhook JSON format](/documentation/docs/features/webhooks/).

* **Webhook authentication**: Requires a [Webhook Token](/documentation/docs/features/webhooks/) rather than your team API token. Anyone with a valid webhook URL can post messages using it, so keep the URL and token private.
* **The "Real World" Test**: This is the best way to test how your system interacts with external services in a production-like environment.
* Format: Receives HTTP POST requests with a JSON message payload.

### Injecting a Message:
You use the Mailinator API to manually push a message into an inbox. [Learn more](/documentation/docs/guides/inject-message).

* **Secure & Private**: Requires your API Key. This should only be done from your backend code or secure CI/CD environment—never from a client-side script where the key could be leaked.
* **Granular Control**: Injection allows you to define the sender, the subject, and the body (HTML or Text) exactly as you need it for a specific test case.
* **Speed**: Since you aren't waiting on a third-party mail server to "eventually" send the email, injection is near-instantaneous for high-speed testing.

:::tip
We recommend using Webhooks to test if your application is correctly sending notifications. If you want to test inbox logic and don't want to wait for a real email to travel from your system to ours, inject it. 
:::
