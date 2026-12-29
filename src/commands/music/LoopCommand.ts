import { ApplyOptions } from "@sapphire/decorators";
import type { Command } from "@sapphire/framework";
import type { ApplicationCommandOptionData } from "discord.js";
import { ApplicationCommandOptionType } from "discord.js";
import type { VentiContext } from "../../structures/CommandContext.js";
import { VentiInteractionContext } from "../../structures/CommandContext.js";
import type { Dispatcher } from "../../structures/Dispatcher.js";
import { LoopType } from "../../structures/Dispatcher.js";
import { PlayerCommand } from "../../structures/VentiCommand.js";
import { Util } from "../../utils/Util.js";

const loopModes = {
    queue: { type: LoopType.ALL, reply: "🔁 **|** Repeating the whole queue. Round and round, like the seasons!" },
    track: { type: LoopType.ONE, reply: "🔂 **|** Repeating this song. A good ballad deserves another listen!" },
    disable: { type: LoopType.NONE, reply: "➡️ **|** Stopped repeating. The queue plays on as usual." }
};

@ApplyOptions<Command.Options>({
    aliases: [],
    name: "loop",
    description: "Choose what to repeat",
    cooldownLimit: 5,
    preconditions: ["isPlayerPlaying", "memberInVoice", "memberVoiceJoinable", "memberInSameVoice"],
    requiredClientPermissions: ["EmbedLinks"]
})
export class LoopCommand extends PlayerCommand {
    protected override readonly slashOptions: ApplicationCommandOptionData[] = [
        {
            name: "queue",
            type: ApplicationCommandOptionType.Subcommand,
            description: "Repeat the whole queue"
        },
        {
            name: "track",
            type: ApplicationCommandOptionType.Subcommand,
            description: "Repeat the current song"
        },
        {
            name: "disable",
            type: ApplicationCommandOptionType.Subcommand,
            description: "Stop repeating"
        }
    ];

    public override async playerRun(ctx: VentiContext, dispatcher: Dispatcher): Promise<any> {
        const mode = await ctx.pickSubcommand();
        if (!Object.hasOwn(loopModes, mode)) {
            return ctx.send({
                embeds: [
                    Util.createEmbed(
                        "error",
                        `Choose what to repeat: ${Object.keys(loopModes)
                            .map(x => `\`${x}\``)
                            .join(", ")}.`,
                        true
                    )
                ]
            });
        }
        const { type, reply } = loopModes[mode as keyof typeof loopModes];
        dispatcher.loopState = type;
        const acknowledged = ctx instanceof VentiInteractionContext && (await ctx.acknowledge());
        if (!acknowledged) await ctx.send({ embeds: [Util.createEmbed("success", reply)] });
        return dispatcher.embedPlayer?.update();
    }
}
