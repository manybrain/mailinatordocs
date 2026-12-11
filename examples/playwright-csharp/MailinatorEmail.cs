using System.Diagnostics;
using mailinator_csharp_client.Clients.ApiClients.Messages;
using mailinator_csharp_client.Models.Messages.Entities;
using mailinator_csharp_client.Models.Messages.Requests;
using mailinator_csharp_client.Models.Responses;

namespace Mailinator.Playwright.Example;

public sealed class MailinatorEmail(MessagesClient messages, string domain)
{
    public static (string ApiToken, string Domain) ReadConfiguration(string? token, string? privateDomain)
    {
        if (string.IsNullOrWhiteSpace(token) || string.IsNullOrWhiteSpace(privateDomain))
            throw new InvalidOperationException("Set MAILINATOR_API_TOKEN and MAILINATOR_DOMAIN before running this test.");
        if (privateDomain.Equals("public", StringComparison.OrdinalIgnoreCase)
            || privateDomain.Equals("mailinator.com", StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("Use a Mailinator private domain for this example.");
        return (token, privateDomain);
    }

    public async Task<FetchMessageResponse> ReceiveAsync(string subject, string body, CancellationToken cancellationToken = default)
    {
        var inbox = $"playwright-csharp-{Guid.NewGuid():N}";
        var posted = await RequestAsync(() => messages.PostMessageAsync(new PostMessageRequest
        {
            Domain = domain,
            Inbox = inbox,
            Message = new MessageToPost { From = "orders@example.com", Subject = subject, Text = body }
        }), cancellationToken);
        if (string.IsNullOrWhiteSpace(posted.Id))
            throw new InvalidOperationException("Injection did not return a message ID");

        try
        {
            await WaitForMessageAsync(inbox, posted.Id, cancellationToken);
            return await RequestAsync(() => messages.FetchMessageAsync(new FetchMessageRequest
            {
                Domain = domain, MessageId = posted.Id
            }), cancellationToken);
        }
        finally
        {
            // Clean up before assertions, with a separate deadline if the test was canceled.
            using var cleanupTimeout = new CancellationTokenSource(TimeSpan.FromSeconds(10));
            await RequestAsync(() => messages.DeleteMessageAsync(new DeleteMessageRequest
            {
                Domain = domain, Inbox = inbox, MessageId = posted.Id
            }), cleanupTimeout.Token);
        }
    }

    public async Task<Message> WaitForMessageAsync(
        string inbox, string messageId, CancellationToken cancellationToken = default,
        TimeSpan? timeout = null, TimeSpan? pollInterval = null)
    {
        var duration = timeout ?? TimeSpan.FromSeconds(30);
        var interval = pollInterval ?? TimeSpan.FromSeconds(1);
        var elapsed = Stopwatch.StartNew();
        while (elapsed.Elapsed < duration)
        {
            var result = await RequestAsync(() => messages.FetchInboxAsync(new FetchInboxRequest
            {
                Domain = domain, Inbox = inbox
            }), cancellationToken);
            if (result.Messages is null)
                throw new InvalidOperationException("Mailinator returned an unexpected inbox response.");
            var matching = result.Messages.Find(message => message.Id == messageId);
            if (matching is not null) return matching;
            var remaining = duration - elapsed.Elapsed;
            if (remaining > TimeSpan.Zero)
                await Task.Delay(remaining < interval ? remaining : interval, cancellationToken);
        }
        throw new TimeoutException($"No matching message arrived within {duration.TotalSeconds} seconds");
    }

    private static async Task<T> RequestAsync<T>(Func<Task<T>> operation, CancellationToken cancellationToken) where T : class
    {
        T result;
        try
        {
            cancellationToken.ThrowIfCancellationRequested();
            // The SDK has no cancellation parameter. This bounds our wait, not the HTTP request.
            result = await operation().WaitAsync(cancellationToken);
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            throw new OperationCanceledException("Mailinator request canceled or timed out.", cancellationToken);
        }
        catch (Exception)
        {
            // Do not retain SDK/server details in an inner exception.
            throw new InvalidOperationException("Mailinator request failed. Check your credentials and connection.");
        }
        return result ?? throw new InvalidOperationException("Mailinator returned an empty response.");
    }
}
