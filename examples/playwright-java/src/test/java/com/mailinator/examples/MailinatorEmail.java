package com.mailinator.examples;

import com.manybrain.mailinator.client.MailinatorClient;
import com.manybrain.mailinator.client.Request;
import com.manybrain.mailinator.client.message.*;

import java.time.Duration;
import java.util.UUID;

final class MailinatorEmail {
  private final MailinatorClient client;
  private final String domain;

  MailinatorEmail(MailinatorClient client, String domain) {
    SdkConfiguration.configure();
    this.client = client;
    this.domain = domain;
  }

  record Configuration(String token, String domain) {}

  static Configuration readConfiguration(String token, String domain) {
    if (token == null || token.isBlank() || domain == null || domain.isBlank())
      throw new IllegalStateException("Set MAILINATOR_API_TOKEN and MAILINATOR_DOMAIN before running this test.");
    if (domain.equalsIgnoreCase("public") || domain.equalsIgnoreCase("mailinator.com"))
      throw new IllegalStateException("Use a Mailinator private domain for this example.");
    return new Configuration(token, domain);
  }

  Message receive(String subject, String body) throws InterruptedException {
    String inbox = "playwright-java-" + UUID.randomUUID();
    PostedMessage posted = request(new PostMessageRequest(
        domain, inbox, new MessageToPost(subject, "orders@example.com", body)));
    if (posted.getId() == null || posted.getId().isBlank())
      throw new IllegalStateException("Injection did not return a message ID");

    try {
      waitForMessage(inbox, posted.getId(), Duration.ofSeconds(30), Duration.ofSeconds(1));
      Message message = request(new GetMessageRequest(domain, posted.getId()));
      if (message.getParts() == null)
        throw new IllegalStateException("Mailinator returned an unexpected message response.");
      return message;
    } finally {
      // Delete only the message created by this test, before returning for assertions.
      request(new DeleteMessageRequest(domain, inbox, posted.getId()));
    }
  }

  Message waitForMessage(String inbox, String messageId, Duration timeout, Duration interval) throws InterruptedException {
    long started = System.nanoTime();
    while (System.nanoTime() - started < timeout.toNanos()) {
      if (Thread.currentThread().isInterrupted()) throw new InterruptedException("Mailinator wait interrupted");
      Inbox result = request(GetInboxRequest.builder().domain(domain).inbox(inbox).build());
      if (result.getMsgs() == null)
        throw new IllegalStateException("Mailinator returned an unexpected inbox response.");
      for (Message message : result.getMsgs()) {
        if (messageId.equals(message.getId())) return message;
      }
      long remaining = timeout.toNanos() - (System.nanoTime() - started);
      if (remaining > 0) Thread.sleep(Duration.ofNanos(Math.min(interval.toNanos(), remaining)));
    }
    throw new IllegalStateException("No matching message arrived within " + timeout.toSeconds() + " seconds");
  }

  private <T> T request(Request<T> operation) {
    T result;
    try {
      result = client.request(operation);
    } catch (RuntimeException error) {
      // Do not retain raw SDK/server details as a cause.
      throw new IllegalStateException("Mailinator request failed. Check your credentials and connection.");
    }
    if (result == null) throw new IllegalStateException("Mailinator returned an empty response.");
    return result;
  }
}
