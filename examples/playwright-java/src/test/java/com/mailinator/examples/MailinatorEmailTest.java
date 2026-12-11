package com.mailinator.examples;

import com.manybrain.mailinator.client.JerseyClient;
import com.manybrain.mailinator.client.MailinatorClient;
import org.junit.jupiter.api.*;

import jakarta.ws.rs.client.ClientRequestContext;
import jakarta.ws.rs.client.ClientRequestFilter;
import jakarta.ws.rs.core.Response;
import org.glassfish.jersey.client.ClientProperties;
import java.time.Duration;

import static org.junit.jupiter.api.Assertions.*;

@Tag("unit")
class MailinatorEmailTest {
  private static Transport transport;

  @BeforeAll
  static void registerOfflineTransport() {
    SdkConfiguration.configure();
    JerseyClient.CLIENT.register((ClientRequestFilter) context -> transport.respond(context), 2000);
  }

  @BeforeEach
  void resetTransport() {
    transport = new Transport();
  }

  private MailinatorEmail helper() {
    return new MailinatorEmail(new MailinatorClient("unused-test-token"), "example.test");
  }

  @Test
  void retrievesExactMessageAndDeletesOnlyThatMessage() throws Exception {
    var message = helper().receive("Order", "Order 12345");
    assertEquals("Order", message.getSubject());
    assertEquals("Order 12345", message.getParts().getFirst().getBody());
    assertTrue(transport.postedPath.startsWith("/api/v2/domains/example.test/inboxes/playwright-java-"));
    assertTrue(transport.postedPath.endsWith("/messages"));
    assertEquals(transport.postedPath + "/expected", transport.deletedPath);
  }

  @Test
  void ignoresUnrelatedMessagesUntilExactIdArrives() throws Exception {
    transport.delayArrival = true;
    var message = helper().waitForMessage("inbox", "expected", Duration.ofSeconds(1), Duration.ofMillis(1));
    assertEquals("expected", message.getId());
    assertEquals(2, transport.inboxReads);
  }

  @Test
  void stopsAtPollingDeadline() {
    assertThrows(IllegalStateException.class,
        () -> helper().waitForMessage("inbox", "expected", Duration.ZERO, Duration.ofMillis(1)));
    assertEquals(0, transport.inboxReads);
  }

  @Test
  void stopsOnHttpErrorsWithoutExposingRawDetails() {
    transport.failInbox = true;
    var error = assertThrows(IllegalStateException.class,
        () -> helper().waitForMessage("inbox", "expected", Duration.ofSeconds(1), Duration.ofMillis(1)));
    assertEquals("Mailinator request failed. Check your credentials and connection.", error.getMessage());
    assertNull(error.getCause());
    assertEquals(1, transport.inboxReads);
  }

  @Test
  void deletesMessageWhenRetrievalFails() {
    transport.failRead = true;
    assertThrows(IllegalStateException.class, () -> helper().receive("Order", "Order 12345"));
    assertEquals(transport.postedPath + "/expected", transport.deletedPath);
  }

  @Test
  void rejectsInjectionWithoutAnId() {
    transport.missingId = true;
    assertThrows(IllegalStateException.class, () -> helper().receive("Order", "Order 12345"));
    assertNull(transport.deletedPath);
  }

  @Test
  void configuresConnectionAndReadTimeouts() {
    assertEquals(10_000, JerseyClient.CLIENT.getConfiguration().getProperty(ClientProperties.CONNECT_TIMEOUT));
    assertEquals(10_000, JerseyClient.CLIENT.getConfiguration().getProperty(ClientProperties.READ_TIMEOUT));
  }

  @Test
  void requiresCredentialsAndPrivateDomain() {
    assertThrows(IllegalStateException.class, () -> MailinatorEmail.readConfiguration(null, null));
    assertThrows(IllegalStateException.class, () -> MailinatorEmail.readConfiguration("unused", "public"));
    assertThrows(IllegalStateException.class, () -> MailinatorEmail.readConfiguration("unused", "MAILINATOR.COM"));
  }

  @Test
  void interruptedWaitDoesNotStartAnotherRequest() {
    Thread.currentThread().interrupt();
    try {
      assertThrows(InterruptedException.class,
          () -> helper().waitForMessage("inbox", "expected", Duration.ofSeconds(1), Duration.ofMillis(1)));
      assertEquals(0, transport.inboxReads);
    } finally {
      Thread.interrupted(); // Clear this test's flag so it cannot affect the next test.
    }
  }

  private static class Transport {
    boolean delayArrival, failInbox, failRead, missingId;
    int inboxReads;
    String postedPath, deletedPath;

    void respond(ClientRequestContext context) {
      String path = context.getUri().getPath();
      assertEquals("api.mailinator.com", context.getUri().getHost());
      assertTrue(path.startsWith("/api/v2/"));
      String json;
      int status = 200;
      if (context.getMethod().equals("POST")) {
        postedPath = path;
        json = missingId ? "{\"status\":\"ok\"}" : "{\"status\":\"ok\",\"id\":\"expected\"}";
      } else if (context.getMethod().equals("DELETE")) {
        deletedPath = path;
        json = "{\"status\":\"ok\",\"count\":1}";
      } else if (path.endsWith("/messages/expected")) {
        if (failRead) { status = 500; json = "{\"error\":\"do-not-print\"}"; }
        else json = "{\"id\":\"expected\",\"subject\":\"Order\",\"parts\":[{\"body\":\"Order 12345\"}]}";
      } else {
        inboxReads++;
        if (failInbox) { status = 401; json = "{\"error\":\"do-not-print\"}"; }
        else json = delayArrival && inboxReads == 1
            ? "{\"msgs\":[{\"id\":\"unrelated\"}]}"
            : "{\"msgs\":[{\"id\":\"unrelated\"},{\"id\":\"expected\"}]}";
      }
      context.abortWith(Response.status(status).type("application/json").entity(json).build());
    }
  }
}
