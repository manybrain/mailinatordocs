//go:build live

package mailinatorexample

import (
	"context"
	"errors"
	"io/fs"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/joho/godotenv"
)

func TestEmail(t *testing.T) {
	// Existing shell/CI variables take precedence over the Git-ignored local file.
	if err := godotenv.Load(".env"); err != nil && !errors.Is(err, fs.ErrNotExist) {
		t.Fatal("Could not load .env. Check its format.")
	}
	config, err := readConfiguration(os.Getenv("MAILINATOR_API_TOKEN"), os.Getenv("MAILINATOR_DOMAIN"))
	if err != nil {
		t.Fatal(err)
	}
	client := newClient(config.token, nil)
	subject := "Your order confirmation"
	body := "Thanks for your order. Your order number is 12345."
	ctx, cancel := context.WithTimeout(t.Context(), 60*time.Second)
	defer cancel()

	message, err := receiveEmail(ctx, client, config.domain, subject, body)
	if err != nil {
		t.Fatal(err)
	}
	if message.Subject != subject {
		t.Error("Email subject did not match")
	}
	// This example injects only plain text, not a multipart email.
	var parts []string
	for _, part := range message.Parts {
		parts = append(parts, part.Body)
	}
	if !strings.Contains(strings.Join(parts, "\n"), body) {
		t.Error("Email body did not contain the expected order confirmation")
	}
}
