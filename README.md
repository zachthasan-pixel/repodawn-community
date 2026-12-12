# Repo Radar · Community Edition

Find recently created GitHub repositories for the projects you care about. See why a repository matched, compare three options side by side and keep notes with your shortlist. No signup or build step.

## Open the dashboard

1. [Download the ZIP](https://github.com/zachthasan-pixel/repo-radar-community/archive/refs/heads/main.zip) and extract it.
2. Open **index.html** in a current browser. The first three cards are examples.
3. Select **+ Project**, enter a name and a few public keywords such as `epub validator`, then save.
4. Choose a time window and click **Scan GitHub**. Select **All projects** to check every search.

### Turn a feed into a shortlist

- Choose **Filters** to narrow by programming language or license, or to see only the new results from the last scan.
- Select **Why this match?** on a scanned result to see the evidence. Sort by match, creation date, activity or stars.
- Click **Compare** on two or three results, then open the comparison from the bottom bar. Selections can span projects.
- Use **Notes** for a trial plan or decision. Your notes are searchable. **Save** and **Hide** move a result into the corresponding tab.
- **Export CSV** saves the filtered tab, including notes. **Backups** downloads a JSON copy of the entire workspace, including hidden items. Restore replaces the current workspace after confirmation. Keep these files private.

Each scan considers up to 30 public GitHub results per project and adds up to five unseen matches. When a known result reappears, its metadata is updated without changing your notes or saved state. Other results keep their previous snapshots. Select a single project to see when that search last succeeded.

The match score awards up to 60 points for keyword overlap, 20 for GitHub result position, 10 for a push within 30 days and 10 for stars on a logarithmic scale. GitHub handles qualifiers such as `language:Python`. The score measures search relevance. Check code quality, dependencies and license terms separately.

### Keep your work when upgrading

The dashboard reads the original Community Edition storage key. Keep the same browser and address. For older downloads, replace just `index.html` at its original location, then open **Backups** and save a copy. Browsers handle local files differently. Export any important data before moving or deleting files. If another tab changes the workspace, back up any unsaved work and reload before editing again.

If your browser restricts local files, run the following from the extracted folder and visit [localhost](http://127.0.0.1:8080).

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

## Run a daily digest

The optional command line tool uses Node.js 22 or newer, with no package install. It runs independently of the dashboard.

```sh
node digest.mjs "epub validator"
```

By default each run prints one JSON line with up to five ranked matches from the past 90 days. For a readable Markdown report, use this alternative.

```sh
node digest.mjs --markdown "epub validator" > picks.md
```

Both formats use the same query history. It remembers up to 5,000 repository names per query in `~/.repo-radar-community/`. A repeated search may return an empty list. Avoid concurrent runs of the same query.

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
