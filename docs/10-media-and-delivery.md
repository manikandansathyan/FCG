# Media and delivery

Films are streamed as HLS with fragmented MP4 segments. Viewer apps read the stream and the film's JSON files from a CDN, in a version folder per publish. Film 1's files are in `media/film` so everything in this package plays locally.

## Film 1, measured

| Property | Value |
| --- | --- |
| Playlist | `film.txt` (HLS, VOD, version 7) |
| Init segment | `init.mp4` |
| Segments | 85 × `seg###.mp4`, 20 s each (last one shorter) |
| Runtime | 1,695 s (28 min 15 s) |
| Video | 24.000 fps (timescale 12288, 512 per frame) |
| Audio | 48 kHz |

Check any delivery: `node packages/media/probe.js media/film`.

## Encoding a new master

`packages/media/encode-hls.sh master.mov out/film` produces the same layout (H.264, keyframe every 2 s, segments forced at 20 s, AAC 48 kHz). It needs ffmpeg and has not been run inside this package. For production, add more renditions (an adaptive ladder such as 1080p, 720p, 480p) with a master playlist.

## CDN layout

```
/films/tower/live.json                    { "version": 3 }   short cache (60 s)
/films/tower/v3/timeline.json             long cache (immutable)
/films/tower/v3/cards.en.json
/films/tower/v3/cards.es.json
/films/tower/v3/subtitles.en.vtt          for native players
/films/tower/media/film.txt, init.mp4, seg000.mp4 …   long cache (immutable)
/img/FCG01_S02_0402_lamb.jpg              long cache
```

- A publish writes a new `v<n>` folder, then updates `live.json`. Rollback is changing `live.json` back.
- Video is versioned separately from text, so fixing a card never re-uploads video.
- Serve HLS with `Content-Type: application/vnd.apple.mpegurl` for the playlist and `video/mp4` for segments; allow range requests.

## Players

- Safari and iOS/tvOS play HLS natively. Other browsers use hls.js (`media/hls.min.js`).
- Android uses ExoPlayer (Media3) with HLS support.
