# Mailinator Documentation 

The new Mailinator documentation site is self-hosted using Docusaurus. This directory contains all the things needed to update and maintain the documents going forward.

## Directory Structure

```text
mailinatordocs/
├── api-examples/
│   └── ruby, python, js, etc.
├── examples/
│   └── Runnable SDK tests and setup instructions
├── openapi/
│   └── mailinator-api.yaml
├── website/
│   ├── blog/
│   ├── docs/
│   ├── scripts/
│   ├── src/
│   ├── static/
│   ├── README
│   ├── sidebars.js
│   ├── package.json
│   └── docusaurus.config.js
└── README
```

## Documentation

Our API and Product documentation are using Docusaurus. To find out more about how to configure, build and run the documentation, read its [README](website/README.md).


## OpenAPI Specification

The OpenAPI (Swagger) specification is **THE** single source of truth for the API docs. Any changes (bugs, updates, etc.) should be made directly to the specification. Once that is done, new API docs can be generated. 

See [AGENTS.md](AGENTS.md) for guidance on how documentation should relate to the OpenAPI spec.

### Test your updates

After making an update to the specification, run the following linter to make sure you didn't introduce any errors. (Warnings are ok). Introducing errors might cause the API documentation to break.

`npx @redocly/cli lint openapi/mailinator-api.yaml`


## Example API Library

The [api examples directory](https://github.com/manybrain/mailinatordocs/tree/main/api-examples) contains code examples taken from our old API docs. For maintained SDK workflows, use the runnable examples below.

Note: No guarantee these code examples are accurate.

## Runnable SDK examples

These examples cover every Mailinator SDK. Each README includes setup, live test commands, and checks that run without credentials.

| Framework | SDK language | Runnable example | Docs guide |
| --- | --- | --- | --- |
| Playwright | JavaScript / TypeScript | [examples/playwright](examples/playwright/README.md) | [Playwright](website/docs/test-automation/Playwright.md) |
| Playwright | Python | [examples/playwright-python](examples/playwright-python/README.md) | [Playwright](website/docs/test-automation/Playwright.md) |
| Playwright | C# | [examples/playwright-csharp](examples/playwright-csharp/README.md) | [Playwright](website/docs/test-automation/Playwright.md) |
| Playwright | Java | [examples/playwright-java](examples/playwright-java/README.md) | [Playwright](website/docs/test-automation/Playwright.md) |
| Cypress | JavaScript / TypeScript | [examples/cypress](examples/cypress/README.md) | [Cypress](website/docs/test-automation/Cypress.md) |
| WebdriverIO | JavaScript / TypeScript | [examples/webdriverio](examples/webdriverio/README.md) | [WebDriverIO](website/docs/test-automation/WebDriverIO.md) |
| Vibium | JavaScript / TypeScript | [examples/vibium](examples/vibium/README.md) | [Vibium](website/docs/test-automation/Vibium.md) |
| RSpec | Ruby | [examples/rspec](examples/rspec/README.md) | [RSpec](website/docs/test-automation/RSpec.md) |
| Go testing | Go | [examples/go](examples/go/README.md) | [Go](website/docs/test-automation/Go.md) |

[Postman](website/docs/test-automation/Postman.md) covers direct API requests using a collection.

## Old Documentation Site

The [old documentation site](https://github.com/manybrain/m8rdocs) still lives here but is out of date.


