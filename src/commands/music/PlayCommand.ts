import { ApplyOptions } from "@sapphire/decorators";
import type { Command } from "@sapphire/framework";
import type { ApplicationCommandOptionData } from "discord.js";
import { ApplicationCommandOptionType, escapeMarkdown, inlineCode } from "discord.js";
import type { LavalinkResponse, Track as ShoukakuTrack } from "shoukaku";
import { LoadType } from "shoukaku";
import type { VentiContext } from "../../structures/CommandContext.js";
import { VentiMessageContext } from "../../structures/CommandContext.js";
import { RequestCommand } from "../../structures/RequestCommand.js";
import { isSearchSource, searchSources, ShoukakuHandler } from "../../structures/ShoukakuHandler.js";
import { Util } from "../../utils/Util.js";

@ApplyOptions<Command.Options>({
    aliases: [],
    name: "play",
    description: "Add a song or a playlist to the queue",
    preconditions: ["isNodeAvailable", "memberInVoice", "memberVoiceJoinable", "memberInSameVoice"],
    requiredClientPermissions: ["EmbedLinks"]
})
export class PlayCommand extends RequestCommand {
    protected override readonly slashOptions: ApplicationCommandOptionData[] = [
        {
            name: "query",
            type: ApplicationCommandOptionType.String,
            description: "Song name, or a YouTube, Spotify or Apple Music link",
            required: true
        },
        {
            name: "source",
            type: ApplicationCommandOptionType.String,
            description: "Where to search for a song name, YouTube by default",
            choices: Object.entries(searchSources).map(([value, { name }]) => ({ name, value }))
        }
    ];

    public override async contextRun(ctx: VentiContext): Promise<any> {
        if (!(await this.prepare(ctx))) return null;

        const query = await ctx.restString("query");
        if (!query) {
            return ctx.send({
                embeds: [Util.createEmbed("error", "What shall I play? Give me a song name or a link after the command.", true)]
            });
        }
        const choice = ctx instanceof VentiMessageContext ? null : await ctx.pickString("source");
        const source = choice && isSearchSource(choice) ? choice : "youtube";

        const node = this.container.client.shoukaku.getIdealNode()!;
        const result = await ShoukakuHandler.restResolve(node, query, source);
        const tracks = "error" in result ? [] : PlayCommand.getTracks(result);
        if (tracks.length === 0) {
            const missing = await ShoukakuHandler.findMissingSource(node, query, source);
            return ctx.send({ embeds: [Util.createEmbed("error", PlayCommand.explainFailure(result, query, missing), true)] });
        }
        return this.enqueue(ctx, tracks, "loadType" in result && result.loadType === LoadType.PLAYLIST ? result.data.info.name : null);
    }

    private static explainFailure(result: LavalinkResponse | { error: string }, query: string, missingSource: string | null): string {
        if (missingSource) return `${missingSource} isn't set up on my music server yet. Try a song name or a YouTube link instead.`;
        if ("error" in result) return `I couldn't load that song: ${inlineCode(result.error)}`;
        if (result.loadType === LoadType.ERROR) return `I couldn't load that song: ${inlineCode(result.data.message)}`;
        return `I know a great many songs, but found none for **${escapeMarkdown(query.slice(0, 200))}**. Try another name or a link.`;
    }

    private static getTracks(result: LavalinkResponse): ShoukakuTrack[] {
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
}
