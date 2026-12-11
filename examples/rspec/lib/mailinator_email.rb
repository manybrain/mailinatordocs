require "json"
require "securerandom"
require "mailinator_client"

class MailinatorEmail
  class Error < StandardError; end

  def self.configuration(env = ENV)
    token = env["MAILINATOR_API_TOKEN"]
    domain = env["MAILINATOR_DOMAIN"]&.strip
    if token.to_s.strip.empty? || domain.to_s.empty?
      raise Error, "Set MAILINATOR_API_TOKEN and MAILINATOR_DOMAIN before running this spec."
    end
    if ["public", "mailinator.com"].include?(domain.downcase)
      raise Error, "Use a Mailinator private domain for this example."
    end
    check_debug_logging!(env)
    { token: token, domain: domain }
  end

  def self.check_debug_logging!(env = ENV)
    if ["1", "true"].include?(env["MAILINATOR_DEBUG_REQUESTS"].to_s.strip.downcase)
      raise Error, "Disable MAILINATOR_DEBUG_REQUESTS before running: SDK debug logs include credentials."
    end
  end

  def initialize(client:, domain:)
    self.class.check_debug_logging!
    @client = client
    @domain = domain
  end

  def receive(subject:, body:)
    inbox = "rspec-#{SecureRandom.uuid}"
    posted = sdk_request do
      @client.messages.post_message(
        domain: @domain, inbox: inbox,
        messageToPost: { from: "orders@example.com", subject: subject, text: body }
      )
    end
    message_id = posted["id"] if posted.is_a?(Hash)
    unless message_id.is_a?(String) && !message_id.strip.empty?
      raise Error, "Injection did not return a message ID"
    end

    begin
      wait_for_message(inbox: inbox, message_id: message_id)
      message = sdk_request { @client.messages.fetch_message(domain: @domain, messageId: message_id) }
      unless message.is_a?(Hash) && message["parts"].is_a?(Array)
        raise Error, "Mailinator returned an unexpected message response."
      end
      message
    ensure
      # Delete only this spec's message before returning its content for assertions.
      sdk_request { @client.messages.delete_message(domain: @domain, inbox: inbox, messageId: message_id) }
    end
  end

  def wait_for_message(inbox:, message_id:, timeout: 30, poll_interval: 1)
    deadline = monotonic_time + timeout
    while monotonic_time < deadline
      result = sdk_request { @client.messages.fetch_inbox(domain: @domain, inbox: inbox) }
      unless result.is_a?(Hash) && result["msgs"].is_a?(Array)
        raise Error, "Mailinator returned an unexpected inbox response."
      end
      message = result["msgs"].find { |item| item.is_a?(Hash) && item["id"] == message_id }
      return message if message

      remaining = deadline - monotonic_time
      sleep([poll_interval, remaining].min) if remaining.positive?
    end
    raise Error, "No matching message arrived within #{timeout} seconds"
  end

  private

  def monotonic_time
    Process.clock_gettime(Process::CLOCK_MONOTONIC)
  end

  def sdk_request
    self.class.check_debug_logging!
    begin
      yield
    rescue StandardError
      # ResponseError can retain raw server content. Do not chain that exception.
      raise Error, "Mailinator request failed. Check your credentials and connection.", cause: nil
    end
  end
end
