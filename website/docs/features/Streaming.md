---
id: streaming
title: Streaming
---

Watch incoming messages in the Mailinator web app or use the Streaming API to receive them in code without polling.

## Live feed in the inbox UI

Open the [Private Team Inbox](https://www.mailinator.com/v4/private/inboxes.jsp?to=*) to watch message summaries arrive over a WebSocket. Use the read-only feed to verify delivery during a test run or watch message throughput during a load test. Pause the feed to inspect the summaries on screen.

## Streaming API

The Streaming API keeps an HTTP connection open and delivers new messages in near real time. Send your team API token in the `Authorization` header. Choose the endpoint for the private scope you need.

- [Stream a private domain](/documentation/docs/api/stream-domain-messages/) by specifying its name, or pass `private` to stream across all of your team's private domains.
- [Stream one inbox](/documentation/docs/api/stream-inbox-messages/) by specifying its domain and inbox name.

Read the `text/event-stream` response one JSON object per line. Skip keepalive objects such as `{"ping":1}` when looking for messages. The API sends message summaries by default. Use `full=true` to include headers and body parts.

### Wait for one test email

Set `MAILINATOR_API_TOKEN` to your team API token and `MAILINATOR_DOMAIN` to your private domain name. Run the command, then send a test email to `signup-test` at that domain.

```bash
curl --no-buffer --max-time 60 \
  --header "Authorization: ${MAILINATOR_API_TOKEN}" \
  "https://api.mailinator.com/api/v2/domains/${MAILINATOR_DOMAIN}/stream/signup-test?limit=1"
```

Example output shows the opening ping followed by a message summary.

```text
{"ping":1}
{"fromfull":"sender@example.com","subject":"Confirm your account","ip":"203.0.113.10","domain":"example-private.com","from":"Sender","origfrom":"Sender <sender@example.com>","to":"signup-test","id":"signup-test-1796435740-0000000000","time":1796435740000,"seconds_ago":0,"source":"EMAIL"}
```

The server closes the stream after one message because `limit=1`. If the stream is still open after 60 seconds, curl ends the request. Opening a second stream for the same inbox or reconnecting immediately after disconnecting can return HTTP `500` with an empty body.

## Polling and webhooks

[List inbox messages](/documentation/docs/api/list-inbox-messages/) for periodic checks or use its `wait` parameter to give a request a bounded wait for new messages. Use [incoming webhooks](/documentation/docs/features/webhooks/) to send JSON into Mailinator from another system.
