---
id: rotate-api-token
title: Rotate Your API Token
---

# Rotate Your API Token

Rotate your Mailinator API token if it has been exposed or when you need to replace the credential used by your team’s integrations.

## Change the token

1. Sign in to Mailinator and open [Team Settings](https://www.mailinator.com/v4/private/team_settings.jsp).
2. Find the **API Token** section and click **Change**.
3. Store the new token in your secret manager or local environment configuration.

Changing the token revokes the old token immediately. Any test suite, CI job, SDK client, CLI, or other integration using the old token will need the new one before it can make authenticated requests again.

## Update and verify your integrations

1. Replace the old token wherever it is configured, including CI secrets and local environment variables. Keep the new token out of source code, logs, and screenshots.
2. Restart any processes that read the token at startup.
3. Run a normal authenticated request or an existing test to confirm each integration works with the new token.

If the old token was exposed, remove published copies and review **Stats** for unexpected usage. For help investigating an exposure, contact [support@manybrain.com](mailto:support@manybrain.com).
