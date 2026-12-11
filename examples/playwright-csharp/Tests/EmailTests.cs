using dotenv.net;
using mailinator_csharp_client;
using Microsoft.Playwright.NUnit;
using NUnit.Framework;

namespace Mailinator.Playwright.Example;

[TestFixture, Category("Live")]
public class EmailTests : PlaywrightTest
{
    [Test]
    public async Task RetrievesEmailAndChecksSubjectAndBody()
    {
        var envPath = Path.GetFullPath(Path.Combine(TestContext.CurrentContext.TestDirectory, "..", "..", "..", ".env"));
        DotEnv.Load(options: new DotEnvOptions(envFilePaths: [envPath], overwriteExistingVars: false));
        var (token, domain) = MailinatorEmail.ReadConfiguration(
            Environment.GetEnvironmentVariable("MAILINATOR_API_TOKEN"),
            Environment.GetEnvironmentVariable("MAILINATOR_DOMAIN"));

        var client = new MailinatorClient(token);
        var helper = new MailinatorEmail(client.MessagesClient, domain);
        const string subject = "Your order confirmation";
        const string body = "Thanks for your order. Your order number is 12345.";

        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(60));
        var message = await helper.ReceiveAsync(subject, body, timeout.Token);

        Assert.That(message.Subject, Is.EqualTo(subject));
        // This example injects only plain text, not a multipart email.
        var receivedBody = string.Join("\n", message.Parts.Select(part => part.Body));
        Assert.That(receivedBody, Does.Contain(body));
    }
}
