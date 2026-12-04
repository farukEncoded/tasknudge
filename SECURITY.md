# Security

## Reporting a problem

If you find a security problem (for example a way to read someone's bot token, send messages as their bot,
or change a sheet you shouldn't), please **don't open a public issue**. Use GitHub's
[private vulnerability report](https://github.com/farukEncoded/tasknudge/security/advisories/new) instead.

## How TaskNudge handles secrets

- The Telegram bot token is stored only in the script's Script Properties, never in a cell, message or log.
- Anyone with **edit** access to the sheet can open the script and read the token. Share edit access only with
  people you trust. Viewers and commenters can't see it.
- If a token leaks: send `/revoke` to @BotFather and connect the new token in *Setup & status*.
- TaskNudge talks only to `api.telegram.org`. There is no TaskNudge server.
- Never post your token, invite links or people's details in issues.
