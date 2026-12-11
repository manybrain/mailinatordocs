# Mailinator Documentation 

The new Mailinator documentation site is self-hosted using Docusaurus. This directory contains all the things needed to update and maintain the documents going forward.

## Directory Structure

```text
mailinatordocs/
├── api-examples/
│   └── ruby, python, js, etc.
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

Our API and Product documentation are using Docusaurus. To find out more about how to configure, build and run the documentation, read its [README](/website/README.md).


## OpenAPI Specification

The OpenAPI (Swagger) specification is **THE** single source of truth for the API docs. Any changes (bugs, updates, etc.) should be made directly to the specification. Once that is done, new API docs can be generated. 

See [AI_INSTRUCTIONS.md](AI_INSTRUCTIONS.md) for guidance on how documentation should relate to the OpenAPI spec.

### Test your updates

After making an update to the specification, run the following linter to make sure you didn't introduce any errors. (Warnings are ok). Introducing errors might cause the API documentation to break.

`npx @redocly/cli lint openapi/mailinator-api.yaml`


## Example API Library

In the [api examples directory](https://github.com/manybrain/mailinatordocs/tree/main/api-examples) are code examples taken from our old API docs. The new docs don't yet provide examples for all of the languages we support. 

Note: No guarantee these code examples are accurate.

### Playwright SDK Example

For runnable Playwright email tests, see the [JavaScript/TypeScript example](examples/playwright/README.md), [Python example](examples/playwright-python/README.md), [C# example](examples/playwright-csharp/README.md), and [Java example](examples/playwright-java/README.md), each using its language's Mailinator SDK.

### Cypress SDK Example

For the same email workflow using Cypress and Node-side SDK tasks, see [examples/cypress](examples/cypress/README.md).

### Ruby and RSpec SDK Example

For the same email workflow using RSpec and the Ruby SDK, see [examples/rspec](examples/rspec/README.md).

### Go SDK Example

For the same email workflow using Go's built-in testing package and Go SDK, see [examples/go](examples/go/README.md).

### Vibium SDK Example

For a browser-driven order form and email checks using Vibium and the JavaScript SDK, see [examples/vibium](examples/vibium/README.md).

### WebdriverIO SDK Example

For the same email workflow using the WebdriverIO local runner and JavaScript SDK, see [examples/webdriverio](examples/webdriverio/README.md).

### Old Documentation Site

The [old documentation site](https://github.com/manybrain/m8rdocs) still lives here but is out of date.


