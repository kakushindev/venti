import { ApplyOptions } from "@sapphire/decorators";
import type { Command } from "@sapphire/framework";
import type { APIEmbedField, ApplicationCommandOptionData, EmbedBuilder, TextChannel, VoiceChannel } from "discord.js";
import { ApplicationCommandOptionType, escapeMarkdown, inlineCode, MessageFlags } from "discord.js";
import type { LavalinkResponse } from "shoukaku";
import { LoadType } from "shoukaku";
import type { VentiContext } from "../../structures/CommandContext.js";
import { VentiMessageContext } from "../../structures/CommandContext.js";
import type { Dispatcher } from "../../structures/Dispatcher.js";
import { ShoukakuHandler } from "../../structures/ShoukakuHandler.js";
import { Track } from "../../structures/Track.js";
import { VentiCommand } from "../../structures/VentiCommand.js";
import { EmbedPlayer } from "../../utils/EmbedPlayer.js";
import { Util } from "../../utils/Util.js";

type AddedTracks = Awaited<ReturnType<Dispatcher["addTracks"]>>;

@ApplyOptions<Command.Options>({
    aliases: [],
    name: "play",
    description: "Add a song or a playlist to the queue",
    preconditions: ["isNodeAvailable", "memberInVoice", "memberVoiceJoinable", "memberInSameVoice"],
    requiredClientPermissions: ["EmbedLinks"]
})
export class PlayCommand extends VentiCommand {
    protected override readonly slashOptions: ApplicationCommandOptionData[] = [
        {
            name: "query",
            type: ApplicationCommandOptionType.String,
            description: "Song name, or a link to a song or playlist",
            required: true
        }
    ];

    public override async contextRun(ctx: VentiContext): Promise<any> {
        const { client } = this.container;
        const data = await client.databases.guild.fetchGuildRequester(ctx.guildId!);
        if (!(ctx instanceof VentiMessageContext)) {
            await ctx.deferReply(data.channel === ctx.channelId ? { flags: MessageFlags.Ephemeral } : {});
        }

        const { channel: requester } = await EmbedPlayer.resolveRequesterChannel(ctx.guild!, data);
        if (requester && requester.id !== ctx.channelId) {
            return ctx.send({
                embeds: [Util.createEmbed("error", `I only take song requests in ${requester.toString()}. Come find me there!`, true)]
            });
        }
        ctx.transient = requester !== undefined;

        const query = ctx instanceof VentiMessageContext ? (await ctx.args!.restResult("string")).unwrapOr(null) : ctx.options.getString("query", true);
        if (!query) {
            return ctx.send({
                embeds: [Util.createEmbed("error", "What shall I play? Give me a song name or a link after the command.", true)]
            });
        }

        const result = await ShoukakuHandler.restResolve(client.shoukaku.getIdealNode()!, query);
        if ("error" in result || result.loadType === LoadType.ERROR) {
            const reason = "error" in result ? result.error : result.data.message;
            return ctx.send({
                embeds: [Util.createEmbed("error", `I couldn't load that song: ${inlineCode(reason)}`, true)]
            });
        }

        const toAdd = PlayCommand.getTracks(result).map(track => ({ track, requester: ctx.author.id }));
        if (toAdd.length === 0) {
            return ctx.send({
                embeds: [Util.createEmbed("error", `I know a great many songs, but found none for **${escapeMarkdown(query.slice(0, 200))}**. Try another name or a link.`, true)]
            });
        }

        const dispatcher = client.shoukaku.getDispatcher({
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

        const added = await dispatcher.addTracks(toAdd);
        if (!dispatcher.player?.track && added.success.length > 0) {
            await dispatcher.player?.playTrack({ track: { encoded: dispatcher.queue[0].base64 } });
        }
        await dispatcher.embedPlayer?.update();

        const isPlaylist = result.loadType === LoadType.PLAYLIST;
        const embeds: EmbedBuilder[] = [];
        // A single song requested by message in the requester channel already shows up on the player.
        if (added.success.length > 0 && (isPlaylist || !(ctx instanceof VentiMessageContext) || !ctx.transient)) {
            const position = dispatcher.queue.length - added.success.length;
            embeds.push(
                isPlaylist
                    ? PlayCommand.createPlaylistEmbed(result.data.info.name, added.success.length, position)
                    : PlayCommand.createTrackEmbed(new Track(toAdd[0].track, ctx.author.id), position)
            );
        }
        if (added.overload.length > 0 || added.duplicate.length > 0) embeds.push(PlayCommand.createSkippedEmbed(added));
        return embeds.length > 0 ? ctx.send({ embeds }) : null;
    }

    private static getTracks(result: LavalinkResponse): Track["track"][] {
        switch (result.loadType) {
            case LoadType.PLAYLIST:
                return result.data.tracks;
            case LoadType.TRACK:
                return [result.data];
            case LoadType.SEARCH:
                return result.data.slice(0, 1);
            default:
                return [];
        }
    }

    private static createTrackEmbed(track: Track, position: number): EmbedBuilder {
        return Util.createEmbed("success", track.displayLink)
            .setAuthor({ name: "🎵 Added to the queue" })
            .setThumbnail(track.displayThumbnail)
            .addFields(...track.displayFields, PlayCommand.createPositionField(position));
    }

    private static createPlaylistEmbed(name: string, size: number, position: number): EmbedBuilder {
        return Util.createEmbed("success", `**${escapeMarkdown(name.slice(0, 200)) || "Unknown playlist"}**\nA whole songbook! I'd better warm up my voice.`)
            .setAuthor({ name: "🎶 Playlist added to the queue" })
            .addFields({ name: "🎼 Songs", value: String(size), inline: true }, PlayCommand.createPositionField(position));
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
