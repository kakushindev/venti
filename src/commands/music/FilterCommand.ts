import { ApplyOptions } from "@sapphire/decorators";
import type { Command } from "@sapphire/framework";
import type { ApplicationCommandOptionData } from "discord.js";
import { ApplicationCommandOptionType, inlineCode } from "discord.js";
import type { VentiContext } from "../../structures/CommandContext.js";
import { VentiInteractionContext } from "../../structures/CommandContext.js";
import type { Dispatcher } from "../../structures/Dispatcher.js";
import { filterPresets, isFilterName } from "../../structures/Filters.js";
import { PlayerCommand } from "../../structures/VentiCommand.js";
import { Util } from "../../utils/Util.js";

@ApplyOptions<Command.Options>({
    aliases: [],
    name: "filter",
    description: "Change how the music sounds",
    cooldownLimit: 5,
    preconditions: ["isPlayerPlaying", "memberInVoice", "memberVoiceJoinable", "memberInSameVoice"],
    requiredClientPermissions: ["EmbedLinks"]
})
export class FilterCommand extends PlayerCommand {
    protected override readonly slashOptions: ApplicationCommandOptionData[] = [
        {
            name: "preset",
            description: "Filter to use",
            type: ApplicationCommandOptionType.String,
            choices: Object.entries(filterPresets).map(([value, { label, emoji }]) => ({ name: `${emoji} ${label}`, value })),
            required: true
        }
    ];

    public override async playerRun(ctx: VentiContext, dispatcher: Dispatcher): Promise<any> {
        const name = (await ctx.pickString("preset"))?.toLowerCase() ?? "";
        if (!isFilterName(name)) {
            const names = Object.keys(filterPresets).map(x => inlineCode(x));
            return ctx.send({
                embeds: [Util.createEmbed("error", `Choose a filter: ${names.join(", ")}.`, true)]
            });
        }
        const acknowledged = ctx instanceof VentiInteractionContext && (await ctx.acknowledge());
        await dispatcher.setFilter(name);
        if (!acknowledged) {
            const { emoji, label } = filterPresets[name];
            await ctx.send({
                embeds: [
                    Util.createEmbed(
                        "success",
                        name === "none"
                            ? "🍃 **|** Removed the filter. Back to the pure sound of my lyre!"
                            : `${emoji} **|** Filter set to **${label}**. It takes a few seconds to kick in.`
                    )
                ]
            });
        }
        return dispatcher.embedPlayer?.update();
    }
}
