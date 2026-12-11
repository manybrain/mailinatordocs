require "webmock/rspec"

WebMock.disable_net_connect!

RSpec.describe MailinatorEmail do
  let(:client) { MailinatorClient::Client.new(auth_token: "unused-test-token") }
  let(:helper) { described_class.new(client: client, domain: "example.test") }
  let(:base) { "https://api.mailinator.com/api/v2/domains/example.test" }
  let(:summary_url) { "#{base}/inboxes/test-inbox?skip=0&limit=50&sort=ascending&decodeSubject=false" }
  let(:inbox_url) { %r{#{Regexp.escape(base)}/inboxes/rspec-[a-f0-9-]+} }
  let(:post_url) { %r{#{Regexp.escape(base)}/inboxes/rspec-[a-f0-9-]+/messages\z} }
  let(:delete_url) { %r{#{Regexp.escape(base)}/inboxes/rspec-[a-f0-9-]+/messages/expected\z} }

  def json_response(payload, status: 200)
    { status: status, body: JSON.generate(payload), headers: { "Content-Type" => "application/json" } }
  end

  def stub_workflow
    stub_request(:post, post_url).with(
      body: { from: "orders@example.com", subject: "Order", text: "Order 12345" }.to_json,
      headers: { "Authorization" => "unused-test-token" }
    ).to_return(json_response({ "status" => "ok", "id" => "expected" }))
    stub_request(:get, inbox_url).to_return(json_response({ "msgs" => [{ "id" => "expected" }] }))
    stub_request(:get, "#{base}/messages/expected").to_return(json_response({
      "subject" => "Order", "parts" => [{ "body" => "Order 12345" }]
    }))
    stub_request(:delete, delete_url).to_return(json_response({ "status" => "ok", "count" => 1 }))
  end

  it "retrieves the injected email and deletes only its exact message ID" do
    stub_workflow
    message = helper.receive(subject: "Order", body: "Order 12345")
    expect(message.fetch("subject")).to eq("Order")
    expect(message.fetch("parts").first.fetch("body")).to eq("Order 12345")
    expect(a_request(:delete, delete_url)).to have_been_made.once
  end

  it "waits for the exact ID instead of returning an unrelated message" do
    stub_request(:get, summary_url).to_return(
      json_response({ "msgs" => [{ "id" => "unrelated" }] }),
      json_response({ "msgs" => [{ "id" => "unrelated" }, { "id" => "expected" }] })
    )
    message = helper.wait_for_message(inbox: "test-inbox", message_id: "expected", poll_interval: 0.001)
    expect(message.fetch("id")).to eq("expected")
    expect(a_request(:get, summary_url)).to have_been_made.twice
  end

  it "stops at the polling deadline" do
    expect {
      helper.wait_for_message(inbox: "test-inbox", message_id: "expected", timeout: 0)
    }.to raise_error(MailinatorEmail::Error, /No matching message arrived/)
    expect(a_request(:get, summary_url)).not_to have_been_made
  end

  it "stops on an HTTP error and keeps raw server details out of the exception" do
    stub_request(:get, summary_url).to_return(json_response({ "error" => "do-not-print" }, status: 401))
    expect {
      helper.wait_for_message(inbox: "test-inbox", message_id: "expected")
    }.to raise_error(MailinatorEmail::Error, "Mailinator request failed. Check your credentials and connection.") { |error|
      expect(error.cause).to be_nil
    }
    expect(a_request(:get, summary_url)).to have_been_made.once
  end

  it "cleans up the injected message when full-message retrieval fails" do
    stub_workflow
    stub_request(:get, "#{base}/messages/expected").to_return(json_response({ "error" => "do-not-print" }, status: 500))
    expect { helper.receive(subject: "Order", body: "Order 12345") }.to raise_error(MailinatorEmail::Error)
    expect(a_request(:delete, delete_url)).to have_been_made.once
  end

  it "rejects an injection response that has no message ID" do
    stub_request(:post, post_url).to_return(json_response({ "status" => "ok" }))
    expect { helper.receive(subject: "Order", body: "Order 12345") }.to raise_error(MailinatorEmail::Error, /message ID/)
    expect(a_request(:delete, delete_url)).not_to have_been_made
  end

  it "rejects malformed inbox responses rather than treating them as empty" do
    stub_request(:get, summary_url).to_return(json_response({}))
    expect {
      helper.wait_for_message(inbox: "test-inbox", message_id: "expected")
    }.to raise_error(MailinatorEmail::Error, /unexpected inbox response/)
  end

  it "requires credentials and a private domain" do
    expect { described_class.configuration({}) }.to raise_error(MailinatorEmail::Error, /Set MAILINATOR_API_TOKEN/)
    expect {
      described_class.configuration({ "MAILINATOR_API_TOKEN" => "unused", "MAILINATOR_DOMAIN" => "public" })
    }.to raise_error(MailinatorEmail::Error, /private domain/)
  end

  it "refuses SDK debug logging before making any requests" do
    allow(ENV).to receive(:[]).and_call_original
    allow(ENV).to receive(:[]).with("MAILINATOR_DEBUG_REQUESTS").and_return(" true ")
    expect { helper }.to raise_error(MailinatorEmail::Error, /MAILINATOR_DEBUG_REQUESTS/)
  end
end
