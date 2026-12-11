package mailinatorexample

import (
	"context"
	"crypto/rand"
	"errors"
	"net/http"
	"strings"
	"time"

	mailinator "github.com/manybrain/mailinator-go-client"
)

var errSDKRequest = errors.New("Mailinator request failed. Check your credentials and connection.")

type configuration struct {
	token  string
	domain string
}

func readConfiguration(token, domain string) (configuration, error) {
	domain = strings.TrimSpace(domain)
	if strings.TrimSpace(token) == "" || domain == "" {
		return configuration{}, errors.New("Set MAILINATOR_API_TOKEN and MAILINATOR_DOMAIN before running this test.")
	}
	if strings.EqualFold(domain, "public") || strings.EqualFold(domain, "mailinator.com") {
		return configuration{}, errors.New("Use a Mailinator private domain for this example.")
	}
	return configuration{token: token, domain: domain}, nil
}

func newClient(token string, transport http.RoundTripper) *mailinator.Client {
	client := mailinator.NewMailinatorClient(token)
	client.HTTPClient = &http.Client{Timeout: 10 * time.Second, Transport: transport}
	return client
}

func receiveEmail(ctx context.Context, client *mailinator.Client, domain, subject, body string) (message *mailinator.Message, err error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	inbox := "go-" + strings.ToLower(rand.Text())
	posted, requestErr := client.PostMessage(&mailinator.PostMessageOptions{
		Domain: domain, Inbox: inbox,
		Message: mailinator.MessageToPost{From: "orders@example.com", Subject: subject, Text: body},
	})
	if requestErr != nil {
		return nil, errSDKRequest // Do not wrap SDK errors that can include raw server content.
	}
	if posted == nil || strings.TrimSpace(posted.Id) == "" {
		return nil, errors.New("Injection did not return a message ID")
	}
	defer func() {
		// Cleanup uses its own HTTP timeout, even after the polling context is canceled.
		_, cleanupErr := client.DeleteMessage(&mailinator.DeleteMessageOptions{
			Domain: domain, Inbox: inbox, MessageId: posted.Id,
		})
		if cleanupErr != nil && err == nil {
			message = nil
			err = errors.New("Mailinator cleanup failed. Check the test inbox.")
		}
	}()

	if err := waitForMessage(ctx, client, domain, inbox, posted.Id, 30*time.Second, time.Second); err != nil {
		return nil, err
	}
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	message, requestErr = client.FetchMessage(&mailinator.FetchMessageOptions{Domain: domain, MessageId: posted.Id})
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	if requestErr != nil {
		return nil, errSDKRequest
	}
	if message == nil || message.Parts == nil {
		return nil, errors.New("Mailinator returned an unexpected message response.")
	}
	return message, nil
}

func waitForMessage(ctx context.Context, client *mailinator.Client, domain, inbox, messageID string, timeout, interval time.Duration) error {
	pollCtx, cancel := context.WithTimeout(ctx, timeout)
	defer cancel()
	for {
		if pollCtx.Err() != nil {
			if ctx.Err() != nil {
				return ctx.Err()
			}
			return errors.New("No matching message arrived before the polling deadline")
		}
		result, err := client.FetchInbox(&mailinator.FetchInboxOptions{
			Domain: domain, Inbox: inbox, Sort: mailinator.Sort("descending"),
		})
		if err != nil {
			return errSDKRequest
		}
		if result == nil || result.Messages == nil {
			return errors.New("Mailinator returned an unexpected inbox response.")
		}
		for _, message := range result.Messages {
			if message.Id == messageID {
				return nil
			}
		}
		timer := time.NewTimer(interval)
		select {
		case <-pollCtx.Done():
			timer.Stop()
		case <-timer.C:
		}
	}
}
