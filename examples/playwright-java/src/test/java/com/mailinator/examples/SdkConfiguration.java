package com.mailinator.examples;

import com.manybrain.mailinator.client.JerseyClient;
import org.glassfish.jersey.client.ClientProperties;

import java.util.logging.Level;
import java.util.logging.Logger;

final class SdkConfiguration {
  private static boolean configured;

  static synchronized void configure() {
    if (configured) return;
    // SDK request logging can contain Authorization headers and email content.
    Logger.getLogger("com.manybrain.mailinator.client").setLevel(Level.OFF);
    // Configure before constructing any SDK request: static WebTargets copy this configuration.
    JerseyClient.CLIENT
        .property(ClientProperties.CONNECT_TIMEOUT, 10_000)
        .property(ClientProperties.READ_TIMEOUT, 10_000);
    configured = true;
  }

  private SdkConfiguration() {}
}
