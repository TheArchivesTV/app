# The Archives TV

[Open The Archives TV](https://thearchivestv.github.io/app/)

The Archives TV combines English-language live TV with scheduled channels from SPELUNKR. Search by channel name, number or country code and save favourites in your browser. The guide works offline after caching. Watching video requires an internet connection.

## Channel and video sources

| Source | How the app uses it |
| --- | --- |
| [SPELUNKR](https://spelunkr.tv/) | The [broadcast lineup](https://spelunkr.tv/broadcast/lineup.json) and versioned programme manifests supplied the channel names, playlists, durations and timing data in `guide.json`. The app calculates its own schedule, so timing can differ from SPELUNKR. |
| [Internet Archive](https://archive.org/) | Hosts the video files played by the SPELUNKR channels. |
| [Australian Freeview](https://freeview.com.au/watch-tv) | The Australia category groups all Australian live channels. Selected ABC and Nine services use [Matt Huisman's Australian playlist](https://i.mjh.nz/au/Sydney/raw-tv.m3u8) and [matching XMLTV schedules](https://i.mjh.nz/au/Sydney/epg.xml.gz). Regional restrictions may apply. |
| [Famelack](https://famelack.com/) · [Public dataset](https://github.com/famelack/famelack-data) | The [TV catalogue](https://raw.githubusercontent.com/famelack/famelack-data/main/tv/categories/all.json) supplies channel names, countries, languages and stream URLs. The [music category](https://raw.githubusercontent.com/famelack/famelack-data/main/tv/categories/music.json) identifies music channels for the Music category. |
| [IPTV-org IPTV](https://github.com/iptv-org/iptv) · [Public API](https://github.com/iptv-org/api) | The refresh script reads [channels](https://iptv-org.github.io/api/channels.json), [feeds](https://iptv-org.github.io/api/feeds.json), [streams](https://iptv-org.github.io/api/streams.json) and [countries](https://iptv-org.github.io/api/countries.json) to identify English-language feeds and find HTTPS HLS streams. |

Live video streams directly from third-party hosts. The app stores listings and stream links. It does not host or redistribute video files.

## Electronic programme guide (EPG)

| Source | How the app uses it |
| --- | --- |
| [IPTV-org EPG](https://github.com/iptv-org/epg) | The [guide mappings](https://iptv-org.github.io/api/guides.json) help confirm channel and feed identities when ranking matches. |
| [EPGShare](https://epgshare01.online/) | Provides the [combined XMLTV guide](https://epgshare01.online/epgshare01/epg_ripper_ALL_SOURCES1.xml.gz). |
| [Open-EPG](https://www.open-epg.com/app/guides.php) | Provides country-specific XMLTV guides. See the [provider changelog](https://www.open-epg.com/app/page.php?p=changelog) for changes. |
| [IPTV-EPG](https://iptv-epg.org/guides) | Provides additional country-specific XMLTV guides. |

The Live TV tab includes channels with English listed as a language and a current programme. Some feeds are multilingual. The refresh script prefers exact channel IDs and otherwise requires a unique normalized name match within the same country. It skips ambiguous matches and expired listings.

To trace a channel in `live.json`, look up its `sources` for the stream directories, `urls` for the actual stream hosts, `epg` for the selected schedule provider and `xmltv` for the matched guide ID.

## Playback and credits

The app uses native browser HLS playback where available and bundles [hls.js 1.7.5](https://github.com/video-dev/hls.js/releases/tag/v1.7.5) as a fallback. See the [included licence](hls.LICENSE.txt). Stream availability varies by region, browser and provider.

[All The Music TV](https://allthemusic.tv/) and the [YouTube IFrame Player API](https://developers.google.com/youtube/iframe_api_reference) were used for the earlier music lineup. That provider remains disabled. Choose **Categories → Music** for music channels from the current lineup, or **Categories → SPELUNKR** for the archive catalogue.

## Keeping listings current

The [GitHub Actions workflow](.github/workflows/live-guide.yml) refreshes live channels, programme schedules, categories, playlist availability and the SPELUNKR catalogue every 12 hours. It publishes the updated site directly to Pages without creating commits. The web app checks for new guide data every hour.

See [setup and maintenance](tools/README.md) for the Pages source setting, schedule, billing safeguards and manual refresh commands.
