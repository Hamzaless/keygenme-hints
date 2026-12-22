# KeygenMe Hints

A bilingual challenge hint archive. Each challenge has ten hint slots.

## GitHub Pages

1. Open Settings → Pages.
2. Set Source to GitHub Actions.
3. Open Actions → Publish hints → Run workflow.

## Repository secrets

Open Settings → Secrets and variables → Actions → New repository secret.

Create these three repository secrets:

| Name | Challenge |
| --- | --- |
| KEYGENME_HINTS | KeygenMe |
| AXIONVM_HINTS | AxionVM KeygenMe |
| AXION_PROTECTOR_HINTS | Axion Protector - KeygenMe |

Each secret is a JSON array containing up to ten items. Both translations are required. Dates use YYYY-MM-DD, interpreted at midnight in Europe/Istanbul. The first hint cannot be published before the scheduled date.

Example for KEYGENME_HINTS:

```json
[
  {
    "date": "2026-12-26",
    "tr": "İlk ipucunu buraya yaz.",
    "en": "Write the first hint here."
  },
  {
    "date": "2026-12-30",
    "tr": "İkinci ipucunu buraya yaz.",
    "en": "Write the second hint here."
  }
]
```

The initial dates are December 26, 2026 for KeygenMe and AxionVM, and January 3, 2027 for Axion Protector. Later dates are chosen by you. Leave a secret unset or use an empty array until you have hints.

After changing a secret, run Publish hints manually or wait for its hourly schedule. GitHub Actions publishes only hints whose date has arrived; unreleased text is excluded from the public output. Published hints are public and may be archived by visitors. Keep previously published entries in the corresponding secret to retain them. Do not include credentials or other sensitive data in hint text.

Scheduled workflows may be delayed by GitHub or disabled after prolonged repository inactivity.

## Local preview

```sh
python3 build.py
python3 -m http.server --directory dist 8000
```

## Download and VirusTotal links

Edit `site/links.json` on the main branch. Each challenge has `download` and `virustotal` fields. Use an HTTPS URL, or `null` to disable the corresponding button. These links are public and must not contain private credentials. Saving the file triggers a new Pages deployment.
