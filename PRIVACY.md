# Privacy Policy

*Last updated: December 29, 2026*

This policy covers the Venti Discord bot run by [Kakushin](https://kakushin.dev).

## What Venti processes

Venti reads messages in the servers it was added to, to find its commands. In a song request channel, which admins can set up, every message is treated as a song request and then deleted from the channel. Venti doesn't keep a copy of your messages. They are never sold or used to train AI models. You can request songs with `/play` or the **Add song** button of the player instead, without writing a message.

When you use a slash command, a button, a menu or a form, Discord also tells Venti who used it and where, so it can respond.

Venti sees who is in its voice channel, to check who may control the music and to pause when everyone left. It joins deafened and does not listen to or record voice.

## What is shared

- **Song searches and links** are sent to our music server, which looks them up on the service they belong to: YouTube, Spotify, Apple Music, or another site you linked to.
- **Lyrics:** the title and artist of a song are sent to [LRCLIB](https://lrclib.net) when someone asks for its lyrics.

Your Discord account is not sent to these services. The player and other replies show who requested a song to everyone in the channel. Discord loads the artwork in them from the service the song comes from.

## What is kept

- **Server settings:** the server ID, the song request channel and its player message, and the prefix, DJ roles, volume and queue settings. They stay after Venti is removed from a server, so that they still work when it is added back.
- **Favorites:** the songs you save, together with your user ID and the time you saved them, until you remove them.
- **Queue:** the songs, who requested them and who voted to skip are only held in memory, and are gone when the player stops.
- **Logs:** error logs may contain Discord IDs. They are only used to fix problems. Searches and the content of messages are not logged.

## Your choices

- See your favorites with `/favorites list`, and remove them with `/favorites remove`.
- Server admins can stop using the song request channel with `/set removerequester`.
- Server admins can remove Venti at any time. It then no longer receives messages from that server.
- [Contact us](#contact) to have all your favorites or the settings of your server deleted.

## Contact

Questions or requests about your data: [hello@kakushin.dev](mailto:hello@kakushin.dev)

## Changes

Changes to this policy are published in this file. Its history shows what changed and when.
