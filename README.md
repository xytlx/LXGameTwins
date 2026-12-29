# LXGameTwins

**0.2.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Compare exported game libraries and review possible duplicate purchases.

[**Download LXGameTwins.html**](https://github.com/xytlx/LXGameTwins/releases/latest/download/LXGameTwins.html) · [All downloads](https://github.com/xytlx/LXGameTwins/releases/latest) · [Chinese guide](README.zh-CN.md)

![The LXGameTwins workspace using demonstration data](docs/preview.png)

## Getting started

Save **LXGameTwins.html** and open it in a recent desktop version of Edge or Chrome. The source ZIP is for developers. The interface starts in English. Switch to Simplified Chinese in the app. If local preference storage is unavailable, the switch works for the current session.

1. Compare the two sides of a match in the sample. Choose **Confirm** or **Dismiss**. Use **Undo** if you change your mind.
2. Choose **Import files** for CSV, TSV or TXT, or **Paste a list** for one title per line. Give each list a store name or select the corresponding column. Imports never include demo entries.
3. Select a library to inspect its rows. Filter by **Check details** to review editions and punctuation, then **Export CSV** to keep all matches and decisions before closing.

This tool compares names across different stores. It does not sign in, verify purchases, delete games or transfer licenses. Alternative titles can be missed. Reports cannot reopen a session. The limit is 20 files per import, 2 MiB per file, 10,000 rows and 20,000 matches.

## Try a sample list

Copy this table into **Paste a list**. Expect two pairs, including one with different editions. The sequel stays separate.

```csv
Title,Platform,Edition,Type
Cloud Courier,Starport,,Game
Cloud Courier,Spruce,,Game
"Orange, Sails",Starport,Standard,Game
"Orange, Sails",Moon Bay,Deluxe,Game
Cloud Courier 2,Moon Bay,,Game
```

## Verification and support

The latest release provides the downloadable files and SHA256SUMS.txt. Keep the old version and export important data before upgrading. Check the new copy before retiring the previous one. For bug reports, include a small synthetic example and the app version. Never post private files or credentials.

[Build and test](docs/verification.md) · [Release notes](CHANGELOG.md) · [Rights and credits](RIGHTS.md) · [MIT license](LICENSE)
