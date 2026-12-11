import os
import time
from contextlib import contextmanager
from urllib.parse import quote
from uuid import uuid4

from mailinator import DeleteMessageRequest, GetInboxRequest, GetMessageRequest
from mailinator.base import RequestData, RequestMethod
from mailinator.models import Inbox, Message


class InjectEmailRequest(RequestData):
    """Compatibility request for the published Python SDK 1.0.9.

    Its PostMessageRequest omits /messages and drops the response ID. Use the
    OpenAPI URL through the SDK, preserving the JSON response without a model.
    """

    def __init__(self, domain, inbox, subject, body):
        super().__init__(
            RequestMethod.POST,
            f"https://api.mailinator.com/api/v2/domains/{quote(domain, safe='')}"
            f"/inboxes/{quote(inbox, safe='')}/messages",
            json={"from": "orders@example.com", "subject": subject, "text": body},
        )


def request(client, operation):
    # SDK exceptions may include raw server error details.
    try:
        return client.request(operation)
    except Exception:
        raise RuntimeError("Mailinator request failed. Check your credentials and connection.") from None


def get_configuration():
    token = os.environ.get("MAILINATOR_API_TOKEN")
    domain = os.environ.get("MAILINATOR_DOMAIN")
    if not token or not domain:
        raise RuntimeError("Set MAILINATOR_API_TOKEN and MAILINATOR_DOMAIN before running this test.")
    if domain.lower() in {"public", "mailinator.com"}:
        raise RuntimeError("Use a Mailinator private domain for this example.")
    return token, domain


def wait_for_message(client, domain, inbox, message_id, timeout_s=30, interval_s=1):
    deadline = time.monotonic() + timeout_s
    while time.monotonic() < deadline:
        result = request(client, GetInboxRequest(domain, inbox))
        if not isinstance(result, Inbox):
            raise RuntimeError("The SDK returned an unexpected inbox response.")
        for message in result.msgs:
            if message.id == message_id:
                return message
        time.sleep(max(0, min(interval_s, deadline - time.monotonic())))
    raise TimeoutError(f"No matching message arrived within {timeout_s} seconds")


@contextmanager
def injected_email(client, domain, subject, body):
    inbox = f"playwright-python-{uuid4()}"
    posted = request(client, InjectEmailRequest(domain, inbox, subject, body))
    message_id = posted.get("id") if isinstance(posted, dict) else None
    if not isinstance(message_id, str) or not message_id:
        raise RuntimeError("Injection did not return a message ID")

    try:
        wait_for_message(client, domain, inbox, message_id)
        message = request(client, GetMessageRequest(domain, message_id))
        if not isinstance(message, Message):
            raise RuntimeError("The SDK returned an unexpected message response.")
        yield message
    finally:
        # Delete only this test's message, including after a failed assertion.
        request(client, DeleteMessageRequest(domain, inbox, message_id))
