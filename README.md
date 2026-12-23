# Letters In

Tracks application deadlines and the recommendation letters each program is still waiting on. An application isn't finished until the letters are in.

Idea from Sergio Ibarra. Built with Claude.

- `web/core.js`: the rules (time zones, reading pasted pages and spreadsheets, emails, PDF, calendar). Tested with `npm test`.
- `web/app.js`, `web/style.css`: the screens. `web/phone.js`: saving, sharing, reminders.
- `ios/`: the iPhone app (Capacitor). `fastlane/`: the App Store page.
- `.github/workflows/`: **TestFlight** builds on GitHub's Mac, **App Store details** uploads the store page, **Website** publishes `web/`.

No server, no account, no AI. It costs nothing to run.

## First-time setup
1. GitHub, Settings, Pages: Source = **GitHub Actions**.
2. [Register the app ID](https://developer.apple.com/account/resources/identifiers/list) `io.github.sergioi1.lettersin`.
3. [App Store Connect](https://appstoreconnect.apple.com/apps): New App, iOS, name **Letters In: Rec Letter Tracker**, that bundle ID, SKU `lettersin`.
4. Add the same 4 secrets as Finals Bestie: `APPLE_TEAM_ID`, `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`.
5. Actions, **TestFlight**, Run workflow. Before the secrets exist it only checks that the app compiles.
