<!--
  - SPDX-FileCopyrightText: 2026 Akshay Rao
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->
# Changelog

The format is based on [Keep a Changelog](https://keepachangelog.com/). Versions use calendar versioning, `YYYY.M.N` (year, month, release within that month), the same as [my Cospend fork](https://github.com/AkshayRao27/cospend-nc).

## 2026.12.0 (unreleased)

First release. The cross-project balances view and settlement from my Cospend fork (up to 2026.10.x), moved to the plugin system that Cospend 4.4.0 introduced, so they work with stock Cospend.

### Fixed

Compared with the view built into the fork:

- A full settlement with someone who owes you in one project while you owe them in another clears both projects, with a bill in each direction. The fork spread the net amount over the projects in one direction, which left both of them open. A partial settlement now only uses the projects that run the same way as the total
- Projects whose currency is written differently, such as "EUR", "eur", "Euro" and "€", are counted as one currency. A name only counts as a currency when it can mean just one: "$", "£", "¥" and "kr" are used by several currencies and stay as typed
- The date and payment mode chosen for a settlement are used. The fork's form ignored both and created the bills with the current time and no payment mode
- Switching the settlement currency resets the form for the new currency instead of keeping the old one's amounts
- Choosing "Balances by people" as the first section sticks after a reload. The fork read the saved setting back as "Balance summary"
- In a narrow settlement pane the date and payment mode fields sit one above the other instead of running past the edge of the card
- People with the same balance are listed by name. Their order used to change from one load to the next
