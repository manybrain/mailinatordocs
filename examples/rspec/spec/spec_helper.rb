require "dotenv"

# Existing shell/CI variables take precedence over the Git-ignored local file.
Dotenv.load(File.expand_path("../.env", __dir__))

require_relative "../lib/mailinator_email"
