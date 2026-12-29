import type { APIEmbedField, EmbedBuilder, TextChannel, VoiceChannel } from "discord.js";
import { escapeMarkdown, inlineCode } from "discord.js";
import type { Track as ShoukakuTrack } from "shoukaku";
import { EmbedPlayer } from "../utils/EmbedPlayer.js";
import { Util } from "../utils/Util.js";
import type { VentiContext } from "./CommandContext.js";
import { VentiMessageContext } from "./CommandContext.js";
import type { Dispatcher } from "./Dispatcher.js";
import { Track } from "./Track.js";
import { VentiCommand } from "./VentiCommand.js";

type AddedTracks = Awaited<ReturnType<Dispatcher["addTracks"]>>;

/** A command that adds songs to the queue, and starts the player when needed. */
export abstract class RequestCommand extends VentiCommand {
    /** Defers the reply and checks that songs may be requested in this channel. Replies and returns false otherwise. */
    protected async prepare(ctx: VentiContext): Promise<boolean> {
        const data = await this.container.client.databases.guild.fetchGuildRequester(ctx.guildId!);
        ctx.transient = data.channel === ctx.channelId;
        if (!(ctx instanceof VentiMessageContext)) await ctx.defer();

        const { channel: requester } = await EmbedPlayer.resolveRequesterChannel(ctx.guild!, data);
        ctx.transient = requester?.id === ctx.channelId;
        if (!requester || ctx.transient) return true;
        await ctx.send({
            embeds: [Util.createEmbed("error", `I only take song requests in ${requester.toString()}. Come find me there!`, true)]
        });
        return false;
    }

    protected async enqueue(ctx: VentiContext, tracks: ShoukakuTrack[], playlist: string | null): Promise<any> {
        const dispatcher = this.container.client.shoukaku.getDispatcher({
            guild: ctx.guild!,
            member: ctx.member!,
            textChannel: ctx.channel as TextChannel,
            voiceChannel: ctx.member!.voice.channel as VoiceChannel
        });
        const response = await dispatcher.connect();
        if (response.error) {
            dispatcher.destroy();
            return ctx.send({
                embeds: [Util.createEmbed("error", `I couldn't join your voice channel: ${inlineCode(response.error)}`, true)]
            });
        }

        const added = await dispatcher.addTracks(tracks.map(track => ({ track, requester: ctx.author.id })));
        if (!dispatcher.player?.track && added.success.length > 0) {
            await dispatcher.player?.playTrack({ track: { encoded: dispatcher.queue[0].base64 } });
        }
        await dispatcher.embedPlayer?.update();

        const embeds: EmbedBuilder[] = [];
        // A single song requested by message in the requester channel already shows up on the player.
        if (added.success.length > 0 && (playlist !== null || !(ctx instanceof VentiMessageContext) || !ctx.transient)) {
            const position = dispatcher.queue.length - added.success.length;
            embeds.push(
                playlist === null
                    ? RequestCommand.createTrackEmbed(new Track(tracks[0], ctx.author.id), position)
                    : RequestCommand.createPlaylistEmbed(playlist, added.success.length, position)
            );
        }
        if (added.overload.length > 0 || added.duplicate.length > 0) embeds.push(RequestCommand.createSkippedEmbed(added));
        return embeds.length > 0 ? ctx.send({ embeds }) : null;
    }

    private static createTrackEmbed(track: Track, position: number): EmbedBuilder {
        return Util.createEmbed("success", track.displayLink)
            .setAuthor({ name: "🎵 Added to the queue" })
            .setThumbnail(track.displayThumbnail)
            .addFields(...track.displayFields, RequestCommand.createPositionField(position));
    }

    private static createPlaylistEmbed(name: string, size: number, position: number): EmbedBuilder {
        return Util.createEmbed("success", `**${escapeMarkdown(name.slice(0, 200)) || "Unknown playlist"}**\nA whole songbook! I'd better warm up my voice.`)
            .setAuthor({ name: "🎶 Playlist added to the queue" })
            .addFields({ name: "🎼 Songs", value: String(size), inline: true }, RequestCommand.createPositionField(position));
    }

    private static createPositionField(position: number): APIEmbedField {
        return { name: "📍 Position", value: position === 0 ? "Playing now" : `#${position}`, inline: true };
    }

    private static createSkippedEmbed({ duplicate, overload, queueLimit }: AddedTracks): EmbedBuilder {
        const reasons: string[] = [];
        if (duplicate.length > 0) reasons.push(`- **${duplicate.length}** already in the queue`);
        if (overload.length > 0) reasons.push(`- **${overload.length}** over this server's limit of ${queueLimit!} songs`);
        return Util.createEmbed("warn", `🍂 **|** I left some songs out:\n${reasons.join("\n")}`);
    }
}
