---
id: webhooks
title: Webhooks
---

# Webhooks

Use incoming webhooks to POST JSON messages into a [Private Domain](/documentation/docs/core/privatemailbox/). The messages appear in your Mailinator inboxes, where you can inspect them through the web interface or retrieve them through the API for test assertions.

## Before you start

1. Choose the private domain that should receive the message.
2. Open [Team Settings](https://www.mailinator.com/v4/private/team_settings.jsp) and create a **Webhook Token** for your integration.
3. Set `MAILINATOR_DOMAIN` to your private domain and `MAILINATOR_WEBHOOK_TOKEN` to the webhook token in your shell or CI environment.

Webhooks authenticate with a webhook token, separate from your team API token. Configure third-party integrations with the webhook token. Keep both the token and the resulting webhook URL private: anyone with a valid webhook URL can post messages using it.

## Send a message

With those environment variables set, run this command to send a message to the `bob` inbox:

```bash
curl --request POST \
  --header 'Content-Type: application/json' \
  --data '{"to":"bob","from":"sender@example.com","subject":"Webhook test","text":"Hello from a webhook."}' \
  "https://api.mailinator.com/api/v2/domains/${MAILINATOR_DOMAIN}/webhook?whtoken=${MAILINATOR_WEBHOOK_TOKEN}"
```

The JSON payload requires a `to` field. Optional fields include `from`, `subject`, `text`, `html`, and `headers`. See the [webhook API reference](/documentation/docs/api/post-webhook-message/) for the request schema.

## Verify delivery

A successful request returns HTTP `200` with a JSON response containing `status` and `id`. Open the `bob` inbox in your selected private domain to inspect the message, or [list its messages through the API](/documentation/docs/api/list-inbox-messages/). Reading private messages through the API requires your team API token.

## Webhook URL forms

You can supply the webhook token in the query string or in the domain segment of the URL:

| Form | URL |
| --- | --- |
| Private domain and query token | `https://api.mailinator.com/api/v2/domains/{domain}/webhook?whtoken={webhook_token}` |
| Token in the path | `https://api.mailinator.com/api/v2/domains/{webhook_token}/webhook/` |

Replace the placeholders with your private domain and webhook token. Use one authentication form for each request.

To target a specific inbox through the URL, use the [inbox webhook endpoint](/documentation/docs/api/post-webhook-inbox-message/):

```text
https://api.mailinator.com/api/v2/domains/{domain}/webhook/bob?whtoken={webhook_token}
```

Keep `to` in the JSON payload for this endpoint as well; the request schema requires it. For the example above, use `"to":"bob"`.
