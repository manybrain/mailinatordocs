import json
from types import SimpleNamespace
from unittest.mock import Mock

import pytest
import requests
from mailinator import Mailinator
from mailinator.models import Inbox

from mailinator_helpers import (
    InjectEmailRequest, get_configuration, injected_email, request, wait_for_message,
)


def response(payload, status=200, content_type="application/json"):
    result = requests.Response()
    result.status_code = status
    result.headers["Content-Type"] = content_type
    result._content = json.dumps(payload).encode()
    return result


@pytest.fixture
def transport(monkeypatch):
    post = Mock(return_value=response({"status": "ok", "id": "expected"}))
    get = Mock(side_effect=[
        response({"msgs": [{"id": "expected"}]}),
        response({"subject": "Order", "parts": [{"body": "Order 12345"}]}),
    ])
    delete = Mock(return_value=response({"status": "ok"}))
    monkeypatch.setattr("mailinator.mailinator.requests.post", post)
    monkeypatch.setattr("mailinator.mailinator.requests.get", get)
    monkeypatch.setattr("mailinator.mailinator.requests.delete", delete)
    return SimpleNamespace(post=post, get=get, delete=delete)


def test_injection_uses_spec_url_and_preserves_returned_id(transport):
    result = request(Mailinator("unused-token"), InjectEmailRequest(
        "example.test", "inbox", "Order", "Order 12345",
    ))
    assert result["id"] == "expected"
    assert transport.post.call_args.args[0] == (
        "https://api.mailinator.com/api/v2/domains/example.test/inboxes/inbox/messages"
    )
    assert transport.post.call_args.kwargs["json"] == {
        "from": "orders@example.com", "subject": "Order", "text": "Order 12345",
    }


def test_waits_for_exact_id_ignoring_unrelated_messages():
    client = Mock()
    client.request.side_effect = [
        Inbox(msgs=[{"id": "unrelated"}]),
        Inbox(msgs=[{"id": "unrelated"}, {"id": "expected"}]),
    ]
    result = wait_for_message(client, "example.test", "inbox", "expected", interval_s=0.001)
    assert result.id == "expected"


def test_times_out_when_inbox_stays_empty():
    client = Mock()
    client.request.return_value = Inbox(msgs=[])
    with pytest.raises(TimeoutError, match="No matching message arrived"):
        wait_for_message(client, "example.test", "inbox", "expected", timeout_s=0.01, interval_s=0.001)


def test_http_error_stops_polling_and_hides_raw_details(monkeypatch):
    get = Mock(return_value=response({"details": "do-not-print"}, status=401))
    monkeypatch.setattr("mailinator.mailinator.requests.get", get)
    with pytest.raises(RuntimeError, match="Mailinator request failed") as caught:
        wait_for_message(Mailinator("unused-token"), "example.test", "inbox", "expected")
    assert get.call_count == 1
    assert "do-not-print" not in str(caught.value)
    assert caught.value.__suppress_context__


def test_rejects_unexpected_sdk_response_instead_of_polling(monkeypatch):
    monkeypatch.setattr("mailinator.mailinator.requests.get", Mock(return_value=response(
        {"msgs": []}, content_type="application/json; charset=utf-8",
    )))
    with pytest.raises(RuntimeError, match="unexpected inbox response"):
        wait_for_message(Mailinator("unused-token"), "example.test", "inbox", "expected")


def test_cleans_up_exact_message_after_assertion_failure(transport):
    with pytest.raises(AssertionError):
        with injected_email(Mailinator("unused-token"), "example.test", "Order", "Order 12345") as email:
            assert email.subject == "Order"
            assert email.parts[0].body == "Order 12345"
            raise AssertionError("Simulated content assertion failure")
    created_url = transport.post.call_args.args[0]
    assert transport.delete.call_args.args[0] == created_url + "/expected"


def test_cleans_up_when_retrieval_fails(transport):
    transport.get.side_effect = [response({"msgs": [{"id": "expected"}]}), requests.ConnectionError("offline")]
    with pytest.raises(RuntimeError, match="Mailinator request failed"):
        with injected_email(Mailinator("unused-token"), "example.test", "Order", "Order 12345"):
            pytest.fail("Must not yield a failed retrieval")
    assert transport.delete.call_args.args[0].endswith("/messages/expected")


def test_rejects_injection_without_message_id(transport):
    transport.post.return_value = response({"status": "ok"})
    with pytest.raises(RuntimeError, match="Injection did not return a message ID"):
        with injected_email(Mailinator("unused-token"), "example.test", "Order", "Order 12345"):
            pytest.fail("Must not yield without a message ID")
    transport.delete.assert_not_called()


def test_requires_configuration_and_rejects_public_domains(monkeypatch):
    monkeypatch.delenv("MAILINATOR_API_TOKEN", raising=False)
    monkeypatch.delenv("MAILINATOR_DOMAIN", raising=False)
    with pytest.raises(RuntimeError, match="Set MAILINATOR_API_TOKEN"):
        get_configuration()
    monkeypatch.setenv("MAILINATOR_API_TOKEN", "unused-token")
    monkeypatch.setenv("MAILINATOR_DOMAIN", "public")
    with pytest.raises(RuntimeError, match="private domain"):
        get_configuration()
