package com.mailinator.examples;

import com.manybrain.mailinator.client.MailinatorClient;
import com.manybrain.mailinator.client.message.Part;
import com.microsoft.playwright.Playwright;
import io.github.cdimascio.dotenv.Dotenv;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.*;

@Tag("live")
class EmailTest {
  @Test
  @Timeout(60)
  void retrievesEmailAndChecksSubjectAndBody() throws Exception {
    // Starts the real Playwright driver; no browser is launched.
    try (Playwright playwright = Playwright.create()) {
      Dotenv env = Dotenv.configure().directory(System.getProperty("user.dir")).ignoreIfMissing().load();
      var config = MailinatorEmail.readConfiguration(
          env.get("MAILINATOR_API_TOKEN"), env.get("MAILINATOR_DOMAIN"));
      var helper = new MailinatorEmail(new MailinatorClient(config.token()), config.domain());
      String subject = "Your order confirmation";
      String body = "Thanks for your order. Your order number is 12345.";

      var message = helper.receive(subject, body);

      assertEquals(subject, message.getSubject());
      // This example injects only plain text, not multiple MIME formats.
      String receivedBody = message.getParts().stream().map(Part::getBody).collect(Collectors.joining("\n"));
      assertTrue(receivedBody.contains(body));
    }
  }
}
