import type { EmbedBuilder, Guild, Message, TextChannel } from "discord.js";
import { prefix as defaultPrefix } from "../config.js";
import { Images } from "../constants/index.js";
import type { Dispatcher } from "../structures/Dispatcher.js";
import { LoopType } from "../structures/Dispatcher.js";
import type { Track } from "../structures/Track.js";
import type { Venti } from "../structures/Venti.js";
import { fetchMessage, isUnknown } from "./Messages.js";
import { Util } from "./Util.js";

const QUEUE_LIST_TRACKS = 10;
// Message content is limited to 2000 characters, the rest is left for the header.
const QUEUE_LIST_LENGTH = 1_800;

export class EmbedPlayer {
    public readonly client!: Venti;
    public readonly guild!: Guild;
    public message: Message | undefined;
    public textChannel: TextChannel | undefined;

    public constructor(public dispatcher: Dispatcher) {
        Object.defineProperty(this, "client", { value: dispatcher.client });
        Object.defineProperty(this, "guild", { value: dispatcher.guild });
    }

    public async fetch(): Promise<void> {
        const data = await this.client.databases.guild.fetchGuildRequester(this.guild.id);
        const requester = await EmbedPlayer.resolveRequesterChannel(this.guild, data);
        this.textChannel = requester.channel;
        this.message = requester.message;
    }

    public async update(): Promise<void> {
        const { message, dispatcher } = this;
        if (!message?.editable || !dispatcher.player) return;
        try {
            if (dispatcher.queue.length > 0) {
                await message.edit({
                    allowedMentions: { parse: [] },
                    embeds: [this.generatePlayingEmbed(dispatcher.queue[0], dispatcher.player)],
                    content: EmbedPlayer.generateQueueList(dispatcher.queue.queued)
                });
            } else {
                const data = await this.client.databases.guild.get(this.guild.id);
                await message.edit({
                    allowedMentions: { parse: [] },
                    embeds: [EmbedPlayer.generateDefaultEmbed(this.guild, data.prefix ?? defaultPrefix)],
                    content: ""
                });
            }
        } catch (error) {
            if (!isUnknown(error)) {
                this.client.logger.error(error);
                return;
            }
            // Someone deleted the player, go back to regular messages.
            this.message = undefined;
            this.textChannel = undefined;
            await this.client.databases.guild.clearGuildRequester(this.guild.id).catch((error_: unknown) => this.client.logger.error(error_));
        }
    }

    /**
     * Checks with Discord that the requester channel and its player still exist.
     * The setting is removed only when one of them is confirmed to be gone. When Discord can't tell,
     * for example during an outage, nothing is returned but the setting is kept.
     */
    public static async resolveRequesterChannel(
        guild: Guild,
        data: { channel: string | null | undefined; message: string | null | undefined }
    ): Promise<{ channel: TextChannel; message: Message } | { channel: undefined; message: undefined }> {
        const none = { channel: undefined, message: undefined };
        if (!data.channel || !data.message) return none;
        try {
            const channel = await guild.channels.fetch(data.channel);
            const message = channel?.isTextBased() ? await fetchMessage(channel, data.message) : null;
            if (message) return { channel: channel as TextChannel, message };
        } catch (error) {
            if (!isUnknown(error)) {
                guild.client.logger.error(error);
                return none;
            }
        }
        await guild.client.databases.guild.clearGuildRequester(guild.id);
        return none;
    }

    public static generateDefaultEmbed(guild: Guild, prefix: string): EmbedBuilder {
        return Util.createEmbed("info")
            .setAuthor({ name: "The stage is quiet...", iconURL: guild.iconURL() ?? undefined })
            .setTitle("🍃 What shall I play for you?")
            .setDescription("Join a voice channel, then send a song name or a link here. I already know every song in Teyvat, so don't hold back!")
            .setImage(Images.DEFAULT_BANNER)
            .setFooter({ text: `Prefix in this server: ${prefix}` });
    }

    /** Lists the upcoming tracks from last to first, so the next one is right above the player. */
    public static generateQueueList(tracks: Track[]): string {
        if (tracks.length === 0) return "**🎼 Up next**\nNothing yet. Send a song name or a link here to add one!";
        const lines: string[] = [];
        let length = 0;
        for (const [i, track] of tracks.slice(0, QUEUE_LIST_TRACKS).entries()) {
            const line = `${i + 1}. ${Util.fieldValue(track.info.author)} - ${track.displayTitle} [${track.displayDuration}] ~ <@${track.requester}>`;
            length += line.length + 1;
            if (length > QUEUE_LIST_LENGTH) break;
            lines.unshift(line);
        }
        const hidden = tracks.length - lines.length;
        if (hidden > 0) lines.unshift(`And **${hidden}** more...`);
        return `**🎼 Up next**\n${lines.join("\n")}`;
    }

    private generatePlayingEmbed(track: Track, player: NonNullable<Dispatcher["player"]>): EmbedBuilder {
        // Not a module constant: this file and Dispatcher import each other, so LoopType is not ready at load time.
        const loopModes = {
            [LoopType.ONE]: "🔂 Looping this song",
            [LoopType.ALL]: "🔁 Looping the queue",
            [LoopType.NONE]: null
        };
        const status = [`📜 ${this.dispatcher.queue.queueSize} in queue`, `🔊 ${player.volume}%`, loopModes[this.dispatcher.loopState]].filter(Boolean);
        return Util.createEmbed("info")
            .setAuthor({ name: player.paused ? "⏸ Paused" : "🎶 Now playing" })
            .setTitle(track.info.title.slice(0, 256) || "Unknown")
            .setURL(track.info.uri ?? null)
            .addFields(...track.displayFields, track.requesterField)
            .setImage(track.displayThumbnail)
            .setFooter({ text: status.join(" • ") });
    }
}
