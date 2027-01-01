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

- Every 12 hours, refresh.py also runs the Australian Freeview importer. It matches the Sydney playlist to XMLTV by exact tvg-id, checks master and media playlists, and requires a current programme. Only browser-tested feeds are configured. An overseas runner can renew an existing URL with a matching schedule even if the stream is regionally blocked. Run `python tools/freeview.py` to refresh just this subset. Test new IDs in the player before adding them to CHANNELS.
- [Famelack TV](https://github.com/famelack/famelack-data) and [IPTV-org](https://github.com/iptv-org/iptv) supply public channel metadata and stream links. English must be listed as a language, including multilingual feeds. Only HTTPS HLS URLs that do not require custom request headers are included. Music channels follow the same English and current EPG rules. The Music category combines IPTV-org genres, Famelack music tags and matching archive channels.
- [IPTV-org EPG](https://github.com/iptv-org/epg) supplies channel mappings. [Open-EPG](https://www.open-epg.com/app/guides.php), [EPGShare](https://epgshare01.online/epgshare01/) and [IPTV-EPG](https://iptv-epg.org/guides) supply XMLTV schedules.
- Prefer matching channel IDs. Otherwise require a unique normalized channel name or ID stem within the same country. Skip ambiguous names, non-main IPTV-org regional variants without a confirmed mapping, placeholders and missing listings. The generator saves one schedule per channel, with provider, XMLTV ID, sources, and Unix timestamps. No video is stored.
- A programme listing does not guarantee playback. Browser CORS rules, codec support, regional availability, provider outages and expiring stream links still apply. Native HLS is used when available, otherwise the included hls.js 1.7.5 library handles playback. See hls.LICENSE.txt.

## Australian channel recovery

[Australian source snapshot](australia-sources.json) preserves the original 28 Australian channels, including 10 Freeview additions. It records channel keys, numbers, names, genres, stream URLs, source providers and exact guide IDs. Scheduled refreshes do not rewrite this file. Keep it as a baseline when changing providers or rebuilding the importer. Programme times expire and must be fetched fresh.

- Check regional names against [Freeview Australia](https://freeview.com.au/watch-tv). The ABC and Nine feeds use Matt Huisman's [Sydney playlist](https://i.mjh.nz/au/Sydney/raw-tv.m3u8) and [XMLTV guide](https://i.mjh.nz/au/Sydney/epg.xml.gz). Match tvg-id to the XMLTV channel ID exactly, including the mjh- prefix. The app key prepends freeview: to that ID. Preserve keys for favourites and numbers for remote tuning.
- The other 18 channels use Famelack or IPTV-org with Open-EPG or EPGShare. See the [provider links](../README.md#channel-and-video-sources). Keep regional variants separate and check for duplicate URLs before merging.
- The original Chrome test played all ten additions with HLS.js preferred and native HLS as fallback where HLS.js is unavailable. Seven, SBS and Network 10 candidates failed or were inconsistent. Retest video playback before restoring any URL, even if its playlist loads.
- After changes, compare the Australia category with this snapshot. Check current listings, advancing video frames, channel numbers and favourites. Run the importer twice to check numbering stability. Do not restore expired listings or assume old URLs still work.

### Australian alternatives checked on 1 January 2027

These are research notes only. Keep the tested channel snapshot separate. The [Sydney playlist](https://i.mjh.nz/au/Sydney/raw-tv.m3u8) and [Sydney XMLTV](https://i.mjh.nz/au/Sydney/epg.xml.gz) also have Melbourne, Brisbane, Adelaide and Perth versions. Replace Sydney in both paths with the same city. The following 50 unique IDs had current listings at the time of testing. Prefix each ID with `mjh-` for XMLTV and use the stream URL supplied by the matching playlist.

| Network | IDs without the prefix | Local playback findings |
| --- | --- | --- |
| Seven | seven, 7two, 7mate and 7flix with -syd, -mel, -bri, -ade or -per, plus 7bravo-fast | Video requests returned HTTP 403 even when playlists loaded. |
| Seven regional | seven with -cns, -mky, -rky, -ssc, -tsv, -twb or -wby, plus 7mate-regional and 7two-regional | Brisbane catalogue. Video requests returned HTTP 403. |
| Network 10 | 10, 10bold (Drama) and 10peach (Comedy) with -nsw, -vic, -qld, -sa or -wa | Programme requests failed. Some ad segments played. Verify the actual programme after the ad break. |
| SBS | sbs-sbst, sbs-2syd, sbs-3syd, sbs-4syd and sbs-5nsw | Master playlists returned HTTP 403. |

[Free-TV Australia](https://github.com/Free-TV/IPTV/blob/master/playlists/playlist_australia.m3u8) reused several of these links. Older direct Seven and SBS addresses returned HTTP 400 or failed DNS lookup. Recheck from the intended viewing region before enabling any of these IDs. Playlist availability alone cannot establish browser playback.
