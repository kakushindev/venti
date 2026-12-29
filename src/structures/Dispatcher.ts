import { clearTimeout, setTimeout } from "node:timers";
import { setTimeout as sleep } from "node:timers/promises";
import type { EmbedBuilder, Guild, Message, Snowflake, TextChannel, VoiceChannel, VoiceState } from "discord.js";
import { codeBlock } from "discord.js";
import type { Player, TrackEndEvent, TrackExceptionEvent, Track as ShoukakuTrack } from "shoukaku";
import { LoadType } from "shoukaku";
import type { DispatcherOptions } from "../typings/index.js";
import { EmbedPlayer } from "../utils/EmbedPlayer.js";
import { deleteMessage } from "../utils/Messages.js";
import { Util } from "../utils/Util.js";
import { Track } from "./Track.js";
import type { FilterName } from "./Filters.js";
import { filterPresets } from "./Filters.js";
import { LoopType, Queue } from "./Queue.js";
import { ShoukakuHandler } from "./ShoukakuHandler.js";
import type { Venti } from "./Venti.js";
import type { VentiRest } from "./VentiRest.js";

const nonEnum = { enumerable: false };
const HISTORY_SIZE = 100;
/** Autoplay gives up after this many songs in a row failed to load. */
const MAX_AUTOPLAY_FAILURES = 5;
const MAX_RETRY_DELAY = 30_000;

export class Dispatcher {
    public readonly guild!: Guild;
    public readonly textChannel!: TextChannel;
    public readonly voiceChannel!: VoiceChannel;
    public readonly queue = new Queue();
    public timeout: NodeJS.Timeout | null = null;
    public votes: string[] = [];
    public loopState: LoopType = LoopType.NONE;
    public autoplay = false;
    public filter: FilterName = "none";
    public player!: Player | null;
    public embedPlayer: EmbedPlayer | undefined;
    /** Identifiers of songs autoplay must not pick again. */
    private readonly history = new Set<string>();
    /** Songs in a row that failed to load. */
    private failures = 0;
    /** Why the current song failed, Lavalink sends this right before the end event. */
    private exception: string | null = null;
    /** The song that already got its second try. */
    private retried: Track | null = null;
    /** Set while a failed song is being handled, nothing plays then. The song stays first in the queue meanwhile. */
    private recovery: AbortController | null = null;
    private _lastMusicMessageID: Snowflake | null = null;
    private _lastExceptionMessageID: Snowflake | null = null;
    private _lastVoiceStateUpdateMessageID: Snowflake | null = null;

    public constructor(
        public readonly client: Venti,
        public readonly options: DispatcherOptions
    ) {
        Object.assign(this, {
            guild: options.guild,
            textChannel: options.textChannel,
            voiceChannel: options.voiceChannel
        });

        Object.defineProperties(this, {
            _lastMusicMessageID: nonEnum,
            _lastVoiceStateUpdateMessageID: nonEnum
        });
    }

    public async connect(): Promise<{ success: boolean; error?: string }> {
        if (this.player) return { success: true };
        const response = await this.client.shoukaku
            .joinVoiceChannel({
                guildId: this.guild.id,
                shardId: this.guild.shardId,
                channelId: this.voiceChannel.id,
                deaf: true
            })
            .catch((error: unknown) => ({ error: (error as Error).message }));
        if ("error" in response) return { success: false, error: response.error };
        this.embedPlayer = new EmbedPlayer(this);
        await this.embedPlayer.fetch();
        this.player = response;
        this.handleEvent(this.player);
        return { success: true };
    }

    public async addTracks(
        data: { track: ShoukakuTrack; requester: string }[]
    ): Promise<{ duplicate: string[]; overload: string[]; success: string[]; queueLimit: number | null }> {
        const settings = await this.client.databases.guild.get(this.guild.id);
        const added: { duplicate: string[]; overload: string[]; success: string[]; queueLimit: number | null } = {
            duplicate: [],
            overload: [],
            success: [],
            queueLimit: settings.max_queue
        };
        for (const { track, requester } of data) {
            if (!settings.allow_duplicate && this.queue.some(x => x.info.identifier === track.info.identifier)) {
                added.duplicate.push(track.encoded);
                continue;
            }
            if (settings.max_queue && !Number.isNaN(settings.max_queue) && this.queue.length >= settings.max_queue) {
                added.overload.push(track.encoded);
                continue;
            }
            this.queue.push(new Track(track, requester));
            added.success.push(track.encoded);
        }
        return added;
    }

    /** Sends an embed to the text channel. The player has to keep going when that fails, so it never throws. */
    public async announce(embed: EmbedBuilder): Promise<Message | null> {
        try {
            return await this.textChannel.send({ embeds: [embed], allowedMentions: { parse: [] } });
        } catch (error) {
            this.client.logger.error(error);
            return null;
        }
    }

    public async setFilter(name: FilterName): Promise<void> {
        await this.player?.setFilters(filterPresets[name].options);
        this.filter = name;
    }

    /** Picks a song from the YouTube mix of a track. */
    private async findSimilar(track: Track): Promise<Track | null> {
        const node = this.client.shoukaku.getIdealNode();
        if (!node) return null;
        let { identifier } = track.info;
        if (track.info.sourceName !== "youtube") {
            const search = await ShoukakuHandler.restResolve(node, `ytsearch:${track.info.author} ${track.info.title}`);
            if ("error" in search || search.loadType !== LoadType.SEARCH || search.data.length === 0) return null;
            identifier = search.data[0].info.identifier;
            this.remember(identifier);
        }
        const mix = await ShoukakuHandler.restResolve(node, `https://www.youtube.com/watch?v=${identifier}&list=RD${identifier}`);
        if ("error" in mix || mix.loadType !== LoadType.PLAYLIST) return null;
        const next = mix.data.tracks.find(x => !this.history.has(x.info.identifier));
        if (!next) return null;
        // Remembered already, so a song that fails to load is not picked over and over.
        this.remember(next.info.identifier);
        return new Track(next, this.client.user!.id);
    }

    private remember(identifier: string): void {
        this.history.add(identifier);
        if (this.history.size > HISTORY_SIZE) this.history.delete(this.history.values().next().value!);
    }

    private async playCurrent(): Promise<void> {
        await this.player?.playTrack({ track: { encoded: this.queue[0].base64 } });
    }

    /** Ends the current song, or the wait after a song that failed. */
    public async skip(): Promise<void> {
        if (!this.recovery) {
            await this.player?.stopTrack();
            return;
        }
        this.recovery.abort();
        this.recovery = null;
        await this.playNext("loadFailed");
    }

    private async playNext(reason: TrackEndEvent["reason"]): Promise<void> {
        const failed = reason === "loadFailed" || reason === "cleanup";
        const previous = this.queue[0];
        this.queue.previousTrack = previous;
        this.queue.shift();
        if (this.loopState === LoopType.ALL && !failed) this.queue.push(previous);
        // A song that was skipped must not come back.
        if (this.loopState === LoopType.ONE && reason === "finished") this.queue.unshift(previous);
        if (this.queue.length === 0 && this.autoplay && this.failures < MAX_AUTOPLAY_FAILURES) {
            const next = await this.findSimilar(previous);
            // Someone may have stopped the player or requested a song in the meantime.
            if (this.client.shoukaku.queue.get(this.guild.id) !== this) return;
            if (next && !this.queue.currentTrack) this.queue.push(next);
        }
        if (this.queue.length > 0) {
            await this.playCurrent();
            return;
        }
        if (!this.embedPlayer?.message) {
            await this.announce(
                Util.createEmbed("info", "That was the last song in the queue. Add another with `play`, and I'll sing on for the price of an apple!").setTitle(
                    "🍃 The ballad has ended"
                )
            );
        }
        this.destroy();
    }

    /** Tries a song again when a new visitor ID may help. Otherwise waits longer after every failure before the next song. */
    private async recover(exception: string): Promise<void> {
        const recovery = new AbortController();
        this.recovery = recovery;
        const track = this.queue[0];
        if (exception.includes("status code: 403") && this.retried !== track) {
            this.retried = track;
            const refreshed = await (this.player!.node.rest as VentiRest).refreshVisitorId();
            if (recovery.signal.aborted) return;
            if (refreshed) {
                this.recovery = null;
                await this.playCurrent();
                return;
            }
        }

        this.failures++;
        const gaveUp = this.autoplay && this.failures >= MAX_AUTOPLAY_FAILURES;
        const hasNext = this.queue.queueSize > 0 || (this.autoplay && !gaveUp);
        const delay = hasNext ? Math.min(1_000 * 2 ** this.failures, MAX_RETRY_DELAY) : 0;
        let hint = "";
        if (hasNext) hint = `I'll try the next song in **${delay / 1_000} seconds**.`;
        else if (gaveUp) hint = `That makes **${this.failures}** songs in a row, so autoplay ends here. Please try again later!`;
        await this.announceException(exception, hint, hasNext ? Math.max(delay, 5_000) : 30_000);
        if (delay > 0) await sleep(delay, undefined, { signal: recovery.signal }).catch(() => undefined);
        if (recovery.signal.aborted) return;
        this.recovery = null;
        await this.playNext("loadFailed");
    }

    /** Replaces the previous error message. In the requester channel it also disappears after a while. */
    private async announceException(exception: string, hint = "", expireAfter = 5_000): Promise<void> {
        const track = this.queue.currentTrack;
        // The stack traces are in the log of Lavalink.
        const reason = exception
            .split("\n")
            .filter(x => x.trim() && !/^\s+at\s/.test(x))
            .join("\n")
            .slice(0, 1_000);
        const message = await this.announce(
            Util.createEmbed("error", `I couldn't play ${track ? track.displayLink : "this song"}, one of my strings snapped! ${hint}\n${codeBlock(reason)}`, true)
        );
        this.oldExceptionMessage = message?.id ?? null;
        if (message && this.embedPlayer?.textChannel) {
            setTimeout(() => {
                if (this.oldExceptionMessage === message.id) this.oldExceptionMessage = null;
            }, expireAfter);
        }
    }

    public destroy(): void {
        this.recovery?.abort();
        this.recovery = null;
        if (this.timeout) clearTimeout(this.timeout);
        this.timeout = null;
        if (this.player) {
            void this.player.destroy();
            void this.client.shoukaku.leaveVoiceChannel(this.guild.id);
        }
        this.oldMusicMessage = null;
        this.oldVoiceStateUpdateMessage = null;
        this.queue.length = 0;
        void this.embedPlayer?.update();
        this.client.shoukaku.queue.delete(this.guild.id);
    }

    public handleEvent(player: Player): void {
        player.on("start", async () => {
            this.votes = [];
            this.remember(this.queue[0].info.identifier);
            void this.embedPlayer?.update();
            if (this.embedPlayer?.message) return;
            const track = this.queue[0];
            const message = await this.announce(
                Util.createEmbed("info", track.displayLink)
                    .setAuthor({ name: "🎶 Now playing" })
                    .setThumbnail(track.displayThumbnail)
                    .addFields(...track.displayFields, track.requesterField)
            );
            this.oldMusicMessage = message?.id ?? null;
        });
        player.on("end", async (data: TrackEndEvent) => {
            // The queue is already empty when the player was stopped.
            if (data.reason === "replaced" || this.client.shoukaku.queue.get(this.guild.id) !== this) return;
            const { exception } = this;
            this.exception = null;
            if (data.reason === "loadFailed") {
                await this.recover(exception ?? "Unknown error");
                return;
            }
            this.failures = 0;
            this.retried = null;
            // The song broke off after it had started.
            if (exception) await this.announceException(exception);
            await this.playNext(data.reason);
        });
        player.on("exception", (data: TrackExceptionEvent) => {
            this.exception = data.exception.message;
        });
    }

    public get listeners(): VoiceState[] {
        if (this.guild.members.me?.voice.channelId && this.player) {
            const states = this.guild.voiceStates.cache.filter(x => x.channelId === this.voiceChannel.id && x.id !== this.client.user!.id);
            return [...states.values()];
        }
        return [];
    }

    public get oldMusicMessage(): Snowflake | null {
        return this._lastMusicMessageID;
    }

    public set oldMusicMessage(id: Snowflake | null) {
        if (this._lastMusicMessageID !== null) {
            void deleteMessage(this.textChannel, this._lastMusicMessageID);
        }
        this._lastMusicMessageID = id;
    }

    public get oldVoiceStateUpdateMessage(): Snowflake | null {
        return this._lastVoiceStateUpdateMessageID;
    }

    public set oldVoiceStateUpdateMessage(id: Snowflake | null) {
        if (this._lastVoiceStateUpdateMessageID !== null) {
            void deleteMessage(this.textChannel, this._lastVoiceStateUpdateMessageID);
        }
        this._lastVoiceStateUpdateMessageID = id;
    }

    public get oldExceptionMessage(): Snowflake | null {
        return this._lastExceptionMessageID;
    }

    public set oldExceptionMessage(id: Snowflake | null) {
        if (this._lastExceptionMessageID !== null) {
            void deleteMessage(this.textChannel, this._lastExceptionMessageID);
        }
        this._lastExceptionMessageID = id;
    }
}
