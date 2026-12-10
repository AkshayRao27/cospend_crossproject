<!--
  - SPDX-FileCopyrightText: 2026 Akshay Rao
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->
# Cospend cross-project balances 🧮

A plugin for [Cospend](https://github.com/julien-nc/cospend-nc) that aggregates balances across several projects & creates one settlement plan covering all of them, with multi-currency support.

It started as a feature of [my Cospend fork](https://github.com/AkshayRao27/cospend-nc) (which I created because Splitwise enshitified to the point of being unusable), and is now a standalone plugin that works with stock Cospend from the Nextcloud app store thanks to Cospend's plugin system.

![Settling with Bob in euros: he owes you in the flat share and you owe him from the ski trip, so one settlement clears both projects](screenshots/settlement.png)

## Contribute

I work on this app in my spare time. If you'd like to help, most of these cost nothing:

- ⭐ Star this repo. It helps other Cospend users find the app.
- 👍 Rate it or leave a comment on the [app store](https://apps.nextcloud.com/apps/cospend_crossproject).
- 🪲 Report bugs you run into (see [Reporting bugs](#reporting-bugs) for where they go).
- 🌍 Translate it. The app's text is set up for translation, but there are no translations yet. If you'd like it in your language, open an issue.
- ☕ If this app helped you (especially if it helped you get away from a recurring subscription fee) do consider supporting it! It's entirely optional.

[![Support me on Ko-fi](https://img.shields.io/badge/Ko--fi-Support%20me-FF5E5B?style=for-the-badge&logo=ko-fi&logoColor=white)](https://ko-fi.com/akshay27) [![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-Support%20me-FFDD00?style=for-the-badge&logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/akshay27) [![Support me on PayPal](https://img.shields.io/badge/PayPal-Support%20me-003087?style=for-the-badge&logo=paypal&logoColor=white)](https://www.paypal.com/donate/?hosted_button_id=EAR8B3LZK793A)

---

## Potential 🚩: Please read this before you install

**Essentially all of the code in this app was written by Claude Code.** I've tested it on stock Cospend 4.6.1 and on my fork, in a desktop browser and on a phone, and I use it on my own prod instance.

I know just enough programming to know how much I absolutely DO NOT know. I cannot review code that is THIS complex. I cannot run security tests or foresee how problematic it is going to be to maintain in the future.

What I can tell you is what it touches: The app has no database tables and no migrations. The balances it shows are what Cospend already calculates, and when you settle, it asks Cospend to create ordinary reimbursement bills, just as you'd entered them by hand (those are still real bills in your real projects, so take a backup before you try it).

There is no support and no warranty.

---

## What it does

Cospend's navigation gets a **Cross-project balances** button. The button opens an interface that lists everyone you have an open balance with and their total, grouped by currency, with a summary of what you owe and are owed per currency. You can expand a person to see the amount from each project.

Pick a person and hit **Settle**. The app creates one reimbursement bill in each project where the two of you have a balance in the chosen currency, for that project's amount. You can settle the full amount or only part of it, change how much goes to each project, and set the date, the payment mode and add a comment.

![Settling up with Bob, from the list of balances to the confirmation](screenshots/settle.gif)

Cospend's settings dialog gets a **Cumulative balances** section, where you choose which section comes first, whether the per-project details start collapsed, and how both lists are sorted.

### What counts

- People are matched across projects by their Nextcloud account, or by name (ignoring case) for members without one.
- The amount from each project is that person's balance as Cospend shows it in that project. In a project with more than two people, that's their balance with the whole group, not only with you.
- Archived projects, federated projects, disabled members and projects you aren't a member of are left out.
- If your admin has switched on "Only consider past bills to compute balances", it applies here too, because the numbers are Cospend's own.

If creating a bill fails partway through a settlement, the app stops there and tells you which projects already got their bill.

---

## Installing

Requires Cospend 4.4.0 or later.

Install it from the Nextcloud [app store](https://apps.nextcloud.com/apps/cospend_crossproject) (Apps > Organization in your Nextcloud), or by hand: download `cospend_crossproject-<version>.tar.gz` from the [releases](https://github.com/AkshayRao27/cospend_crossproject/releases), extract it into your Nextcloud `apps/` (or `custom_apps/`) directory, and enable it:

```bash
occ app:enable cospend_crossproject
```

Then reload Cospend.

### Coming from my fork

Up to 2026.10.x, my fork had this view built in. From 2026.12.0 on, the fork leaves it to this app. Your settings carry over, since the app stores them under the same names, and old `/cross-project` links in the fork open this app.

## Building

```bash
npm ci
npm run build      # writes js/
npm test           # balance and settlement logic
npm run lint
npm run stylelint
```

`scripts/package-release.sh` builds the release archive from the committed files only. `scripts/seed-demo.mjs` fills a test instance with demo projects, and `scripts/screenshots.mjs` uses them to make the images in `screenshots/`.

## Reporting bugs

Problems with this app go to [this repo's issues](https://github.com/AkshayRao27/cospend_crossproject/issues). Anything about Cospend itself belongs [upstream](https://github.com/julien-nc/cospend-nc/issues).

## Licence

AGPL-3.0-or-later. Parts of the code are ported from Cospend and keep Nextcloud's copyright line. See [LICENSES/](LICENSES/).

🤖 Generated with [Claude Code](https://claude.com/claude-code) <!-- unslop-ignore -->
