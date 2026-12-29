import { randomUUID } from "node:crypto";
import type { APIEmbedField } from "discord.js";
import { escapeMarkdown } from "discord.js";
import type { Track as ShoukakuTrack } from "shoukaku";
import { Images } from "../constants/index.js";
import { Util } from "../utils/Util.js";

const sourceNames: Record<string, string | undefined> = { youtube: "YouTube", spotify: "Spotify", applemusic: "Apple Music", soundcloud: "SoundCloud" };

export class Track {
    /** Identifies this request, the same song can be in the queue more than once. */
    public readonly id = randomUUID();
    public readonly base64: string;
    public readonly info: ShoukakuTrack["info"];
    public readonly displayTitle: string;

    public constructor(
        public readonly track: ShoukakuTrack,
        public readonly requester: string
    ) {
        this.info = track.info;
        this.base64 = track.encoded;
        const title = this.info.title.length > 45 ? `${this.info.title.slice(0, 45)}...` : this.info.title;
        this.displayTitle = escapeMarkdown(title).replaceAll(/[[\]]/gu, "\\$&");
    }

    /** Bold title, linked to the source when there is one. */
    public get displayLink(): string {
        return this.info.uri ? `**[${this.displayTitle}](${this.info.uri})**` : `**${this.displayTitle}**`;
    }

    public get displayDuration(): string {
        return this.info.isStream ? "LIVE" : Util.readableTime(this.info.length);
    }

    public get displaySource(): string {
        return sourceNames[this.info.sourceName] ?? this.info.sourceName;
    }

    /** Embed fields shared by every message that presents a track. */
    public get displayFields(): APIEmbedField[] {
        return [
            { name: "🎤 Artist", value: Util.fieldValue(this.info.author), inline: true },
            { name: "⏱️ Duration", value: this.displayDuration, inline: true }
        ];
    }

    public get requesterField(): APIEmbedField {
        return { name: "🙋 Requested by", value: `<@${this.requester}>`, inline: true };
    }

    public get displayThumbnail(): string {
        if (this.info.artworkUrl) return this.info.artworkUrl;
        if (this.info.sourceName === "youtube") return `https://i.ytimg.com/vi/${this.info.identifier}/hqdefault.jpg`;
        return Images.DEFAULT_BANNER;
    }
}
