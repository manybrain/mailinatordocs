RSpec.describe "Mailinator email" do
  it "retrieves an email and checks its subject and body" do
    config = MailinatorEmail.configuration
    client = MailinatorClient::Client.new(auth_token: config.fetch(:token))
    helper = MailinatorEmail.new(client: client, domain: config.fetch(:domain))
    subject = "Your order confirmation"
    body = "Thanks for your order. Your order number is 12345."

    message = helper.receive(subject: subject, body: body)

    expect(message.fetch("subject")).to eq(subject)
    # This example injects only plain text, not a multipart email.
    received_body = message.fetch("parts").map { |part| part.fetch("body") }.join("\n")
    expect(received_body).to include(body)
  end
end
