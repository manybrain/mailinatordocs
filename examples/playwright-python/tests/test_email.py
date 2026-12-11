from mailinator import Mailinator

from mailinator_helpers import get_configuration, injected_email


def test_retrieves_email_and_checks_subject_and_body():
    token, domain = get_configuration()
    client = Mailinator(token)
    subject = "Your order confirmation"
    body = "Thanks for your order. Your order number is 12345."

    # This first pytest/Playwright example checks the SDK without a browser fixture.
    with injected_email(client, domain, subject, body) as message:
        assert message.subject == subject
        # The injected email contains only plain text, not multiple MIME formats.
        received_body = "\n".join(part.body for part in message.parts)
        assert body in received_body
