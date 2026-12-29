<div align="center">

# Venti

**A drunk music bot**

[![License](https://img.shields.io/github/license/kakushindev/venti)](https://github.com/kakushindev/venti/blob/main/LICENSE)
[![Version](https://img.shields.io/github/package-json/v/kakushindev/venti)](https://github.com/kakushindev/venti/blob/main/package.json)
[![Build](https://github.com/kakushindev/venti/actions/workflows/build.yml/badge.svg?branch=main)](https://github.com/kakushindev/venti/actions/workflows/build.yml)

</div>

---

## Description
Venti the bard— A Discord music bot with Lavalink featured with an awesome new thing on Discord.

## Features
- Play songs and playlists from YouTube, Spotify and Apple Music
- A song request channel with a player: queue, loop, shuffle, volume, filters and a form to add songs
- Lyrics of the current song
- Personal favorites
- Autoplay of similar songs when the queue ends

## Installation
Needs Node.js 26, pnpm, PostgreSQL 15 or newer and Lavalink 4.0.8 or newer.

1. Copy `.env_example` to `.env` and fill it in.
2. Copy `application.example.yml` to `application.yml`. Spotify and Apple Music are off until you add their credentials, everything else works without an account.
3. Start Lavalink with `docker compose up -d`.
4. Run `pnpm install`, then `pnpm db:migrate` to create the tables.
5. Run `pnpm compile`, then `pnpm start`.

### Updating a database from before Prisma 8
Back it up, then run these once instead of step 4. The first command only records that your tables match the baseline, the second adds what is new.

```sh
pnpm db:sign 20261229T0657_baseline --no-advance-ref
pnpm db:migrate
```

## Privacy and terms

Venti doesn't keep your messages. The [privacy policy](PRIVACY.md) explains what it does store, and the [terms of service](TERMS.md) apply when you use the bot.

> **© All character belong to [Hoyoverse](https://www.hoyoverse.com/)**
