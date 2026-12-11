# Playwright Java email example

Use Playwright with JUnit and the Mailinator Java SDK to inject one plain-text
email, wait for its exact ID, and check its subject and body. The helper deletes
only that message before returning it to the test for assertions.

The live test initializes the real Playwright driver without launching a browser.
Maven sets `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1`, so this first SDK integration test
needs no browser download or application server. Injection bypasses SMTP and does
not test whether your application sends email.

## Install the development SDK

You need **JDK 21**, Maven 3.9 or newer, and Git. Set `JAVA_HOME` to JDK 21 before
building the SDK and running this example.

The example uses `com.manybrain:mailinator-client:2.5.1` from the SDK's `develop`
branch, pinned to commit `684c031dd5c789567eea7e0247df738a96ff1713`. That version
is not yet published on Maven Central. Build it locally first; the older Central
release is not interchangeable with this example.

From this example directory:

```bash
git clone --branch develop --single-branch https://github.com/manybrain/mailinator-java-client.git .sdk/mailinator-java-client
git -C .sdk/mailinator-java-client checkout --detach 684c031dd5c789567eea7e0247df738a96ff1713
mvn -f .sdk/mailinator-java-client/pom.xml -Dmaven.test.skip=true -Dmaven.javadoc.skip=true install
```

This installs the SDK into your local Maven repository without publishing it.
The dependency build skips the SDK's own tests and javadocs; the example's tests
run separately below. The `.sdk` checkout is ignored by Git. Use JDK 21 for this
source build because the pinned SDK's Lombok version predates newer JDKs.

## Configure and run

You need a Mailinator API token and a private domain with API access and message
injection enabled for your account.

```bash
cp .env.example .env
```

On Windows PowerShell, use `Copy-Item .env.example .env`. Edit `.env` with your API
token and actual private domain, then run:

```bash
mvn -Dtest.groups=live test
```

The live test loads the Git-ignored `.env` from this directory. Existing shell or
CI environment variables take precedence. Never commit credentials. Missing
configuration causes a clear failure, not a skipped test.

The example uses the development SDK's standard request classes and documented
API paths. It does not rewrite URLs or add a compatibility request.

## Timeouts and logging

`SdkConfiguration` sets 10-second connection and read timeouts before any SDK
request is constructed. The SDK uses static request targets, so configure it
before using those classes. The helper polls once per second and checks a
30-second deadline between requests. A request can extend beyond that deadline.

JUnit requests interruption after 60 seconds. This does not guarantee cancellation
of a blocking HTTP request; the connection/read timeouts still apply. The helper
attempts targeted cleanup in `finally`, but interruption or a request failure can
leave a message behind, especially if injection finishes without returning its ID.

The development SDK can log request headers and bodies. The example disables its
package logger before requests and replaces SDK exceptions with a safe error
message without retaining their raw cause.

## Files

- [EmailTest.java](src/test/java/com/mailinator/examples/EmailTest.java): the live Playwright/JUnit test.
- [MailinatorEmail.java](src/test/java/com/mailinator/examples/MailinatorEmail.java): SDK workflow and configuration checks.
- [SdkConfiguration.java](src/test/java/com/mailinator/examples/SdkConfiguration.java): timeouts and request-log control.
- [MailinatorEmailTest.java](src/test/java/com/mailinator/examples/MailinatorEmailTest.java): offline SDK transport tests.
- [pom.xml](pom.xml): pinned dependencies, plugins, and test groups.

## Check without credentials

After installing the development SDK:

```bash
mvn test
```

The default group is `unit`. These tests run the real SDK's request construction
and JSON parsing, with a Jakarta request filter returning stub responses before
HTTP is sent. Surefire uses separate JVMs for test classes so the offline filter
cannot leak into the live test. The default command does not launch Playwright.

To test application email sending, install a Playwright browser following the
[Java setup guide](https://playwright.dev/java/docs/intro), then launch a browser
and page in the test. Replace injection with the action that sends to a unique
inbox, and match by subject or another unique value instead of the injected ID.
Keep API tokens in Java, outside `page.evaluate()`.

See the [Playwright guide](../../website/docs/test-automation/Playwright.md),
[pinned development SDK](https://github.com/manybrain/mailinator-java-client/tree/684c031dd5c789567eea7e0247df738a96ff1713),
and [Playwright Java test runners](https://playwright.dev/java/docs/test-runners).
