package mailinatorexample

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strings"
	"testing"
	"time"
)

type stubTransport struct {
	inboxReads     int
	postedPath     string
	deletedPath    string
	delayArrival   bool
	failInbox      bool
	failRead       bool
	missingID      bool
	malformedInbox bool
	postedSubject  string
	postedBody     string
	afterRead      func()
	failDelete     bool
}

func (s *stubTransport) RoundTrip(req *http.Request) (*http.Response, error) {
	if req.URL.Host != "api.mailinator.com" || req.Header.Get("Authorization") != "unused-test-token" {
		return nil, errors.New("unexpected SDK host or authorization")
	}
	status, body := http.StatusOK, ""
	switch {
	case req.Method == http.MethodPost:
		s.postedPath = req.URL.Path
		var payload struct{ From, Subject, Text string }
		if err := json.NewDecoder(req.Body).Decode(&payload); err != nil {
			return nil, err
		}
		if payload.From != "orders@example.com" {
			return nil, errors.New("unexpected sender")
		}
		s.postedSubject, s.postedBody = payload.Subject, payload.Text
		body = `{"id":"expected","status":"ok"}`
		if s.missingID {
			body = `{"status":"ok"}`
		}
	case req.Method == http.MethodDelete:
		s.deletedPath = req.URL.Path
		body = `{"status":"ok","count":1}`
		if s.failDelete {
			status, body = 500, `{"error":"do-not-print"}`
		}
	case strings.HasSuffix(req.URL.Path, "/messages/expected"):
		encoded, err := json.Marshal(map[string]any{
			"id": "expected", "subject": s.postedSubject,
			"parts": []map[string]string{{"body": s.postedBody}},
		})
		if err != nil {
			return nil, err
		}
		body = string(encoded)
		if s.afterRead != nil {
			s.afterRead()
		}
		if s.failRead {
			status, body = 500, `{"error":"do-not-print"}`
		}
	default:
		s.inboxReads++
		if req.URL.Query().Get("sort") != "descending" {
			return nil, errors.New("expected explicit sort")
		}
		body = `{"msgs":[{"id":"unrelated"},{"id":"expected"}]}`
		if s.delayArrival && s.inboxReads == 1 {
			body = `{"msgs":[{"id":"unrelated"}]}`
		}
		if s.failInbox {
			status, body = 401, `{"error":"do-not-print"}`
		}
		if s.malformedInbox {
			body = `{}`
		}
	}
	return &http.Response{StatusCode: status, Header: http.Header{"Content-Type": {"application/json"}},
		Body: io.NopCloser(strings.NewReader(body)), Request: req}, nil
}

func TestReceivesExactEmailAndCleansUp(t *testing.T) {
	transport := &stubTransport{}
	client := newClient("unused-test-token", transport)
	message, err := receiveEmail(context.Background(), client, "example.test", "Order", "Order 12345")
	if err != nil {
		t.Fatal(err)
	}
	if message.Subject != "Order" || len(message.Parts) != 1 || message.Parts[0].Body != "Order 12345" {
		t.Fatal("expected subject and body from the injected email")
	}
	if !strings.HasPrefix(transport.postedPath, "/api/v2/domains/example.test/inboxes/go-") ||
		!strings.HasSuffix(transport.postedPath, "/messages") {
		t.Fatal("incorrect injection path")
	}
	if transport.deletedPath != transport.postedPath+"/expected" {
		t.Fatal("must delete only the injected message")
	}
	if client.HTTPClient.Timeout != 10*time.Second {
		t.Fatal("expected 10-second HTTP timeout")
	}
	if transport.postedSubject != "Order" || transport.postedBody != "Order 12345" {
		t.Fatal("expected injection payload to match the test email")
	}
}

func TestWaitsForExpectedID(t *testing.T) {
	transport := &stubTransport{delayArrival: true}
	err := waitForMessage(context.Background(), newClient("unused-test-token", transport),
		"example.test", "inbox", "expected", time.Second, time.Millisecond)
	if err != nil || transport.inboxReads != 2 {
		t.Fatalf("expected delayed matching message: %v", err)
	}
}

func TestPollingDeadline(t *testing.T) {
	transport := &stubTransport{}
	err := waitForMessage(context.Background(), newClient("unused-test-token", transport),
		"example.test", "inbox", "expected", 0, time.Millisecond)
	if err == nil || !strings.Contains(err.Error(), "No matching message arrived") {
		t.Fatal("expected polling timeout")
	}
	if transport.inboxReads != 0 {
		t.Fatal("must stop at the deadline")
	}
}

func TestStopsOnHTTPErrorWithoutRawDetails(t *testing.T) {
	transport := &stubTransport{failInbox: true}
	err := waitForMessage(context.Background(), newClient("unused-test-token", transport),
		"example.test", "inbox", "expected", time.Second, time.Millisecond)
	if err == nil || err.Error() != "Mailinator request failed. Check your credentials and connection." {
		t.Fatal("expected safe SDK error")
	}
	if errors.Unwrap(err) != nil || transport.inboxReads != 1 {
		t.Fatal("must not retain or retry the SDK error")
	}
}

func TestCleanupAfterRetrievalFailure(t *testing.T) {
	transport := &stubTransport{failRead: true}
	_, err := receiveEmail(context.Background(), newClient("unused-test-token", transport), "example.test", "Order", "Order 12345")
	if err == nil || transport.deletedPath != transport.postedPath+"/expected" {
		t.Fatal("failed retrieval must still clean up")
	}
}

func TestRejectsMissingInjectionID(t *testing.T) {
	transport := &stubTransport{missingID: true}
	_, err := receiveEmail(context.Background(), newClient("unused-test-token", transport), "example.test", "Order", "Order 12345")
	if err == nil || transport.deletedPath != "" {
		t.Fatal("must reject missing ID without deleting anything")
	}
}

func TestRejectsMalformedInbox(t *testing.T) {
	transport := &stubTransport{malformedInbox: true}
	err := waitForMessage(context.Background(), newClient("unused-test-token", transport),
		"example.test", "inbox", "expected", time.Second, time.Millisecond)
	if err == nil || !strings.Contains(err.Error(), "unexpected inbox response") {
		t.Fatal("expected malformed-response error")
	}
}

func TestCanceledContextDoesNotStartRequest(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	transport := &stubTransport{}
	_, err := receiveEmail(ctx, newClient("unused-test-token", transport), "example.test", "Order", "Order 12345")
	if !errors.Is(err, context.Canceled) || transport.postedPath != "" {
		t.Fatal("must stop before injection when canceled")
	}
}

func TestCancellationDuringReadStillCleansUp(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	transport := &stubTransport{afterRead: cancel}
	_, err := receiveEmail(ctx, newClient("unused-test-token", transport), "example.test", "Order", "Order 12345")
	if !errors.Is(err, context.Canceled) {
		t.Fatal("must honor cancellation before returning the fetched email")
	}
	if transport.deletedPath != transport.postedPath+"/expected" {
		t.Fatal("cancellation must not prevent targeted cleanup")
	}
}

func TestCleanupFailureKeepsEarlierError(t *testing.T) {
	for _, failRead := range []bool{false, true} {
		t.Run(map[bool]string{false: "cleanup only", true: "retrieval and cleanup"}[failRead], func(t *testing.T) {
			transport := &stubTransport{failDelete: true, failRead: failRead}
			_, err := receiveEmail(context.Background(), newClient("unused-test-token", transport), "example.test", "Order", "Order 12345")
			if err == nil || strings.Contains(err.Error(), "do-not-print") || errors.Unwrap(err) != nil {
				t.Fatal("must return a safe error")
			}
			if failRead && err != errSDKRequest {
				t.Fatal("cleanup must not replace the earlier retrieval error")
			}
			if !failRead && !strings.Contains(err.Error(), "cleanup failed") {
				t.Fatal("must report failed cleanup after successful retrieval")
			}
		})
	}
}

func TestRequiresConfigurationAndPrivateDomain(t *testing.T) {
	if _, err := readConfiguration("", ""); err == nil {
		t.Fatal("must require configuration")
	}
	if _, err := readConfiguration("unused", "public"); err == nil {
		t.Fatal("must reject public domain")
	}
	if _, err := readConfiguration("unused", "MAILINATOR.COM"); err == nil {
		t.Fatal("must reject public inboxes")
	}
}
