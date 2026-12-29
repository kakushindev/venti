import { ApplyOptions } from "@sapphire/decorators";
import type { Command } from "@sapphire/framework";
import type { ApplicationCommandOptionData } from "discord.js";
import { ApplicationCommandOptionType } from "discord.js";
import type { VentiContext } from "../../structures/CommandContext.js";
import { VentiInteractionContext } from "../../structures/CommandContext.js";
import { Track } from "../../structures/Track.js";
import { VentiCommand } from "../../structures/VentiCommand.js";
import { Util } from "../../utils/Util.js";

@ApplyOptions<Command.Options>({
    aliases: [],
    name: "favorites",
    description: "See or edit your favorite songs",
    requiredClientPermissions: ["EmbedLinks"]
})
export class FavoritesCommand extends VentiCommand {
    protected override readonly slashOptions: ApplicationCommandOptionData[] = [
        {
            name: "list",
            type: ApplicationCommandOptionType.Subcommand,
            description: "See your favorite songs"
        },
        {
            name: "remove",
            type: ApplicationCommandOptionType.Subcommand,
            description: "Remove a song from your favorites",
            options: [
                {
                    name: "position",
                    description: "Position in your favorites",
                    type: ApplicationCommandOptionType.Integer,
                    minValue: 1,
                    required: true
                }
            ]
        }
    ];

    public override async contextRun(ctx: VentiContext): Promise<any> {
        // A personal list, nobody else has to see it.
        if (ctx instanceof VentiInteractionContext) ctx.transient = true;
        const { favorites } = this.container.client.databases;
        const tracks = await favorites.list(ctx.author.id);
        if (tracks.length === 0) {
            return ctx.send({
                embeds: [Util.createEmbed("error", "Your songbook is still empty. Use `favorite` while a song is playing to save it!", true)]
            });
        }

        if ((await ctx.pickSubcommand()) === "remove") {
            const position = (await ctx.pickInteger("position")) ?? 0;
            const track = tracks.at(position - 1);
            if (position < 1 || !track) {
                return ctx.send({
                    embeds: [Util.createEmbed("error", `Choose a position from \`1\` to \`${tracks.length}\` in your favorites.`, true)]
                });
            }
            await favorites.remove(ctx.author.id, track);
            return ctx.send({
                embeds: [Util.createEmbed("success", `💔 **|** Removed ${new Track(track, ctx.author.id).displayLink} from your favorites.`)]
            });
        }

        const list = Util.fitLines(
            tracks.map((x, i) => {
                const track = new Track(x, ctx.author.id);
                return `${i + 1}. ${track.displayLink} \`${track.displayDuration}\``;
            }),
            3_800
        );
        return ctx.send({
            embeds: [
                Util.createEmbed("info", list)
                    .setAuthor({ name: `❤️ Favorites of ${ctx.author.username}`, iconURL: ctx.author.displayAvatarURL() })
                    .setFooter({ text: `📜 ${tracks.length} songs • Play them all with playfavorites` })
            ]
        });
    }
}
