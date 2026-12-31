# Live TV guide

Run `python tools/refresh.py` with Python 3.10 or newer from the checkout. No packages or API keys are needed. The script writes only live.json in the checkout and caches the public source files in the system temporary directory for four hours. Allow about 1 GB for the compressed feeds. The site checks live.json on startup and hourly. It hides channels without a current listing and never loops an expired schedule.

## Optional automatic refresh

The included GitHub Actions workflow is disabled unless you opt in. After publishing the files, select **Settings → Pages → Source → GitHub Actions** and create the Actions repository variable **ENABLE_LIVE_GUIDE** with value **true**. Run **Refresh live TV guide** manually once. The workflow builds the Pages artifact twice daily and on pushes to main. It does not commit changes to your repository. If using branch publishing instead, refresh and include live.json when you publish.

## Sources and matching

See the [full source credits](../README.md#channel-and-video-sources) for the channel catalogues, XMLTV feeds, SPELUNKR, Internet Archive and playback libraries.

- [Famelack TV](https://github.com/famelack/famelack-data) and [IPTV-org](https://github.com/iptv-org/iptv) supply public channel metadata and stream links. English must be listed as a language, including multilingual feeds. Only HTTPS HLS URLs that do not require custom request headers are included. Music channels remain excluded.
- [IPTV-org EPG](https://github.com/iptv-org/epg) supplies channel mappings. [Open-EPG](https://www.open-epg.com/app/guides.php), [EPGShare](https://epgshare01.online/epgshare01/) and [IPTV-EPG](https://iptv-epg.org/guides) supply XMLTV schedules.
- Prefer matching channel IDs. Otherwise require a unique normalized channel name or ID stem within the same country. Skip ambiguous names, non-main IPTV-org regional variants without a confirmed mapping, placeholders and missing listings. The generator saves one schedule per channel, with provider, XMLTV ID, sources, and Unix timestamps. No video is stored.
- A programme listing does not guarantee playback. Browser CORS rules, codec support, regional availability, provider outages and expiring stream links still apply. Native HLS is used when available, otherwise the included hls.js 1.7.5 library handles playback. See hls.LICENSE.txt.
