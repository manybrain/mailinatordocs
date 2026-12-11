using mailinator_csharp_client.Clients.ApiClients.Messages;
using mailinator_csharp_client.Clients.HttpClient;
using mailinator_csharp_client.Models.Messages.Entities;
using mailinator_csharp_client.Models.Responses;
using NUnit.Framework;
using RestSharp;

namespace Mailinator.Playwright.Example;

[TestFixture, Category("Unit")]
public class MailinatorEmailTests
{
    [Test]
    public async Task RetrievesTheExactMessageAndDeletesOnlyThatMessage()
    {
        var transport = new StubTransport();
        var helper = new MailinatorEmail(new MessagesClient(transport, "domains"), "example.test");
        var email = await helper.ReceiveAsync("Order", "Order 12345");

        Assert.That(email.Subject, Is.EqualTo("Order"));
        Assert.That(email.Parts.Select(part => part.Body), Does.Contain("Order 12345"));
        Assert.That(transport.PostedResource, Does.StartWith("https://api.mailinator.com/api/v2/domains/example.test/inboxes/").And.EndWith("/messages"));
        Assert.That(transport.DeletedResource, Is.EqualTo(transport.PostedResource + "/expected"));
        Assert.That(transport.Resources.Any(resource => resource.EndsWith("/unrelated")), Is.False);
    }

    [Test]
    public async Task WaitsForExpectedIdInsteadOfReturningAnUnrelatedMessage()
    {
        var transport = new StubTransport { DelayArrival = true };
        var helper = new MailinatorEmail(new MessagesClient(transport, "domains"), "example.test");
        var summary = await helper.WaitForMessageAsync("inbox", "expected", pollInterval: TimeSpan.FromMilliseconds(1));
        Assert.That(summary.Id, Is.EqualTo("expected"));
        Assert.That(transport.InboxReads, Is.EqualTo(2));
    }

    [Test]
    public async Task StopsAtPollingDeadline()
    {
        var transport = new StubTransport();
        var helper = new MailinatorEmail(new MessagesClient(transport, "domains"), "example.test");
        await Assert.ThrowsAsync<TimeoutException>(() => helper.WaitForMessageAsync("inbox", "expected", timeout: TimeSpan.Zero));
    }

    [Test]
    public async Task StopsOnErrorsAndSuppressesRawSdkDetails()
    {
        var transport = new StubTransport { FailInbox = true };
        var helper = new MailinatorEmail(new MessagesClient(transport, "domains"), "example.test");
        var error = await Assert.ThrowsAsync<InvalidOperationException>(() => helper.WaitForMessageAsync("inbox", "expected"));
        Assert.That(error!.Message, Is.EqualTo("Mailinator request failed. Check your credentials and connection."));
        Assert.That(error.InnerException, Is.Null);
        Assert.That(error.ToString(), Does.Not.Contain("do-not-print"));
        Assert.That(transport.InboxReads, Is.EqualTo(1));
    }

    [Test]
    public async Task DeletesTheInjectedMessageWhenRetrievalFails()
    {
        var transport = new StubTransport { FailRead = true };
        var helper = new MailinatorEmail(new MessagesClient(transport, "domains"), "example.test");
        await Assert.ThrowsAsync<InvalidOperationException>(() => helper.ReceiveAsync("Order", "Order 12345"));
        Assert.That(transport.DeletedResource, Is.EqualTo(transport.PostedResource + "/expected"));
    }

    [Test]
    public async Task RejectsInjectionWithoutAnId()
    {
        var transport = new StubTransport { MissingId = true };
        var helper = new MailinatorEmail(new MessagesClient(transport, "domains"), "example.test");
        await Assert.ThrowsAsync<InvalidOperationException>(() => helper.ReceiveAsync("Order", "Order 12345"));
        Assert.That(transport.DeletedResource, Is.Null);
    }

    [Test]
    public async Task CancellationBoundsWaitingForAnUnresponsiveSdkRequest()
    {
        var transport = new StubTransport { HangInbox = true };
        var helper = new MailinatorEmail(new MessagesClient(transport, "domains"), "example.test");
        using var timeout = new CancellationTokenSource(TimeSpan.FromMilliseconds(50));
        await Assert.ThrowsAsync<OperationCanceledException>(() => helper.WaitForMessageAsync("inbox", "expected", timeout.Token));
    }

    [Test]
    public async Task CanceledTokenDoesNotStartAnotherRequest()
    {
        var transport = new StubTransport();
        var helper = new MailinatorEmail(new MessagesClient(transport, "domains"), "example.test");
        await Assert.ThrowsAsync<OperationCanceledException>(() => helper.WaitForMessageAsync("inbox", "expected", new CancellationToken(true)));
        Assert.That(transport.InboxReads, Is.Zero);
    }

    [Test]
    public void RequiresCredentialsAndAPrivateDomain()
    {
        Assert.Throws<InvalidOperationException>(() => MailinatorEmail.ReadConfiguration(null, null));
        Assert.Throws<InvalidOperationException>(() => MailinatorEmail.ReadConfiguration("unused-token", "public"));
        Assert.Throws<InvalidOperationException>(() => MailinatorEmail.ReadConfiguration("unused-token", "MAILINATOR.COM"));
    }

    private sealed class StubTransport : IHttpClient
    {
        public bool DelayArrival, FailInbox, FailRead, MissingId, HangInbox;
        public int InboxReads;
        public string? PostedResource, DeletedResource;
        public List<string> Resources { get; } = [];

        public RestRequest GetRequest(string url, Method method) => new(url, method);

        public Task<T> ExecuteAsync<T>(RestRequest request)
        {
            // Let RestSharp resolve the SDK's URL-segment parameters without sending HTTP.
            using var builder = new RestClient("https://api.mailinator.com/api/v2/");
            var resource = builder.BuildUri(request).AbsoluteUri;
            Resources.Add(resource);
            object result;
            if (typeof(T) == typeof(PostMessageResponse))
            {
                PostedResource = resource;
                result = new PostMessageResponse { Id = MissingId ? "" : "expected" };
            }
            else if (typeof(T) == typeof(FetchInboxResponse))
            {
                InboxReads++;
                if (FailInbox) throw new Exception("do-not-print");
                if (HangInbox) return new TaskCompletionSource<T>().Task;
                var messages = new List<Message> { new() { Id = "unrelated" } };
                if (!DelayArrival || InboxReads > 1) messages.Add(new Message { Id = "expected" });
                result = new FetchInboxResponse { Messages = messages };
            }
            else if (typeof(T) == typeof(FetchMessageResponse))
            {
                if (FailRead) throw new Exception("do-not-print");
                result = new FetchMessageResponse { Subject = "Order", Parts = [new Part { Body = "Order 12345" }] };
            }
            else if (typeof(T) == typeof(DeleteMessageResponse))
            {
                DeletedResource = resource;
                result = new DeleteMessageResponse();
            }
            else throw new InvalidOperationException("Unexpected request type");
            return Task.FromResult((T)result);
        }

        public Task<T> ExecuteAsync<T>(RestRequest request, Func<RestResponse, T> deserialize)
            => throw new NotSupportedException("This example uses the SDK's normal JSON operations.");
    }
}
