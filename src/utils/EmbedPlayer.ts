import type { Guild, Message, TextChannel } from "discord.js";
import { prefix as defaultPrefix } from "../config.js";
import type { Dispatcher } from "../structures/Dispatcher.js";
import type { Venti } from "../structures/Venti.js";
import { fetchMessage, isUnknown } from "./Messages.js";
import type { PlayerPanel } from "./PlayerPanel.js";
import { createIdlePanel, createPlayingPanel } from "./PlayerPanel.js";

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
            let panel: PlayerPanel;
            if (dispatcher.queue.length > 0) {
                panel = createPlayingPanel(dispatcher);
            } else {
                const data = await this.client.databases.guild.get(this.guild.id);
                panel = createIdlePanel(this.guild, data.prefix ?? defaultPrefix);
            }
            // Players sent before Components V2 still have content and an embed, which Discord wants emptied to convert them.
            await message.edit({ ...panel, content: null, embeds: [], allowedMentions: { parse: [] } });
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
}
