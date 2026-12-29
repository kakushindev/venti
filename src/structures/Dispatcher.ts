import { clearTimeout, setTimeout } from "node:timers";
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
import { ShoukakuHandler } from "./ShoukakuHandler.js";
import type { Venti } from "./Venti.js";

const nonEnum = { enumerable: false };
const HISTORY_SIZE = 100;

export enum LoopType {
    NONE = 0,
    ALL = 1,
    ONE = 2
}

export class Queue extends Array<Track> {
    public previousTrack!: Track;
    public get currentTrack(): Track | undefined {
        return this[0];
    }

    public get queueSize(): number {
        return Math.max(0, this.length - 1);
    }

    public get queued(): Track[] {
        return this.filter((x, i) => i !== 0);
    }

    /** Shuffles the upcoming tracks, the first one is playing and has to stay in place. */
    public shuffle(): void {
        for (let i = this.length - 1; i > 1; i--) {
            const j = 1 + Math.floor(Math.random() * i);
            [this[i], this[j]] = [this[j], this[i]];
        }
    }
}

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

    public destroy(): void {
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
            if (data.reason === "replaced") return;
            this.queue.previousTrack = this.queue[0];
            this.queue.shift();
            if (["loadFailed", "cleanup"].includes(data.reason) && this.queue.length > 0) {
                await player.playTrack({ track: { encoded: this.queue[0].base64 } });
                return;
            }
            if (this.loopState === LoopType.ALL) this.queue.push(this.queue.previousTrack);
            // A song that was skipped must not come back.
            if (this.loopState === LoopType.ONE && data.reason === "finished") this.queue.unshift(this.queue.previousTrack);
            if (this.queue.length === 0 && this.autoplay) {
                const next = await this.findSimilar(this.queue.previousTrack);
                // Someone may have stopped the player or requested a song in the meantime.
                if (this.client.shoukaku.queue.get(this.guild.id) !== this) return;
                if (next && !this.queue.currentTrack) this.queue.push(next);
            }
            if (this.queue.length > 0) {
                await player.playTrack({
                    track: {
                        encoded: this.queue[0].base64
                    }
                });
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
        });
        player.on("exception", async (data: TrackExceptionEvent) => {
            const track = this.queue.currentTrack;
            const message = await this.announce(
                Util.createEmbed("error", `I couldn't play ${track ? track.displayLink : "this song"}, one of my strings snapped!\n${codeBlock(data.exception.message)}`, true)
            );
            this.oldExceptionMessage = message?.id ?? null;
            if (this.embedPlayer?.textChannel) {
                setTimeout(() => {
                    this.oldExceptionMessage = null;
                }, 5_000);
            }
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
