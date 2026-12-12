# Repo Radar · Community Edition

Find recently created GitHub repositories for the projects you care about. Save promising tools, hide distractions and export a shortlist. No signup or build step.

## Open the dashboard

1. [Download the ZIP](https://github.com/zachthasan-pixel/repo-radar-community/archive/refs/heads/main.zip) and extract it.
2. Open **index.html** in a current browser. The first three cards are examples.
3. Select **Add project**, enter a name and a few public keywords such as `epub validator`, then save.
4. Choose a time window and click **Scan GitHub**. Select **All projects** to check every search.

Each scan ranks the first 30 public matches using GitHub search order, recent pushes and stars. It adds up to five unseen repositories per project. Earlier results stay in the feed. Saved and hidden items stay out of future scans for that project. The CSV contains the currently filtered tab.

If your browser restricts local files, run the following from the extracted folder and visit [localhost](http://127.0.0.1:8080).

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Keep using the same browser and address. Clearing browser storage or moving the file can remove access to your list. Export important selections first.

## Run a daily digest

The optional command line tool uses Node.js 22 or newer, with no package install. It runs independently of the dashboard.

```sh
node digest.mjs "epub validator"
```

Each run prints one JSON line with up to five new matches from the past 90 days in GitHub search order. It remembers up to 5,000 repository names per query in `~/.repo-radar-community/`. A repeated search may return an empty list. Avoid concurrent runs of the same query.

For a daily run at 8 a.m. local time, use your scheduler. Example for cron on Linux or macOS, after replacing the absolute paths with your own.

```cron
0 8 * * * /absolute/path/to/node /absolute/path/to/digest.mjs "epub validator" >> /absolute/path/to/picks.jsonl
```

### Optional local AI reviews

If you already run Ollama with a downloaded local model, set `RADAR_MODEL` to its installed name for a digest run. Example for a POSIX shell with the model below installed.

```sh
RADAR_MODEL=llama3.2 node digest.mjs "epub validator"
```

The CLI sends the keywords and public result metadata to the local Ollama endpoint on port 11434. Leave the variable unset to skip AI. Model output is a suggestion based on metadata. Review the actual repository, dependencies and license before using code.

## Data and limits

Search keywords and filters go to GitHub. Use public terms only. The dashboard stores projects and selections in the browser. The CLI writes its own history locally. Neither needs a token or a hosted Repo Radar account. GitHub may limit anonymous requests. Wait before retrying, or scan one project at a time.

## Contributing

Run `node --test test.mjs` for the offline checks. Please include reproduction steps with bug reports and a test with behavioral changes. Avoid posting private search terms, exports or credentials.

## License

[GNU Affero General Public License, version 3 only](LICENSE) (AGPL-3.0-only). This repository contains the standalone Community Edition. Repo Radar is independent of GitHub.
