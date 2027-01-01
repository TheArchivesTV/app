# Automatic guide maintenance

The [workflow](../.github/workflows/live-guide.yml) runs on the public repository's main branch at **03:17 and 15:17 UTC** every day, on pushes to main and on manual dispatch. GitHub may delay scheduled jobs. No opt-in variable is required.

## One-time setup

After the files are on main, enable Actions and select **Settings → Pages → Build and deployment → Source → GitHub Actions**. Check **Actions → Refresh The Archives TV** for a successful build and deployment. To test without waiting for the next scheduled time, use **Run workflow** on main.

The jobs skip non-public repositories and use standard Ubuntu runners. No persistent Actions cache is created. Only the static site is uploaded, with a 25 MB size limit and one-day artifact retention. [GitHub's billing rules](https://docs.github.com/en/billing/concepts/product-billing/github-actions) and any account-wide spending limits still apply. [Scheduled workflows can be disabled after 60 days without repository activity](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).

## What each run does

1. Read the last published guide data when available to preserve channel numbers and provide a fallback. The checked-in files provide a baseline if Pages is unavailable.
2. Refresh the English channel lists, genre metadata and programme listings. Keep unexpired listings when an individual guide is missing but the channel is still available. No matches at all stops publication.
3. Refresh the SPELUNKR lineup and fetch changed manifests. Keep the previous record when a manifest fails. Use the fallback host if the primary lineup is unavailable.
4. Check the start of the HLS playlists without downloading video segments. Prioritise working links and keep other links as fallbacks because the runner may be in a different region. Retry them on the next run.
5. Publish a Pages artifact without committing to the repository. The app checks both catalogues on startup and hourly. The displayed update time reflects the live guide generation time.

For a manual local refresh, run these commands in order from the repository root with Python 3.10+ and PowerShell 7. They update the local JSON files. The XMLTV downloads use a four-hour temporary cache and need about 1 GB of free space.

```powershell
python tools/refresh.py
pwsh -File tools/spelunkr.ps1
python tools/maintenance.py check
```

## Sources and matching

See the [full source credits](../README.md#channel-and-video-sources) for the channel catalogues, XMLTV feeds, SPELUNKR, Internet Archive and playback libraries.

- [Famelack TV](https://github.com/famelack/famelack-data) and [IPTV-org](https://github.com/iptv-org/iptv) supply public channel metadata and stream links. English must be listed as a language, including multilingual feeds. Only HTTPS HLS URLs that do not require custom request headers are included. Music channels follow the same English and current EPG rules. The Music category combines IPTV-org genres, Famelack music tags and matching archive channels.
- [IPTV-org EPG](https://github.com/iptv-org/epg) supplies channel mappings. [Open-EPG](https://www.open-epg.com/app/guides.php), [EPGShare](https://epgshare01.online/epgshare01/) and [IPTV-EPG](https://iptv-epg.org/guides) supply XMLTV schedules.
- Prefer matching channel IDs. Otherwise require a unique normalized channel name or ID stem within the same country. Skip ambiguous names, non-main IPTV-org regional variants without a confirmed mapping, placeholders and missing listings. The generator saves one schedule per channel, with provider, XMLTV ID, sources, and Unix timestamps. No video is stored.
- A programme listing does not guarantee playback. Browser CORS rules, codec support, regional availability, provider outages and expiring stream links still apply. Native HLS is used when available, otherwise the included hls.js 1.7.5 library handles playback. See hls.LICENSE.txt.
