import { ApplyOptions } from "@sapphire/decorators";
import type { Command } from "@sapphire/framework";
import type { ApplicationCommandOptionData } from "discord.js";
import { ApplicationCommandOptionType } from "discord.js";
import type { VentiContext } from "../../structures/CommandContext.js";
import type { Dispatcher } from "../../structures/Dispatcher.js";
import { PlayerCommand } from "../../structures/VentiCommand.js";
import { Util } from "../../utils/Util.js";

@ApplyOptions<Command.Options>({
    aliases: [],
    name: "remove",
    description: "Remove a song from the queue",
    preconditions: ["isPlayerPlaying", "memberInVoice", "memberVoiceJoinable", "memberInSameVoice"],
    requiredClientPermissions: ["EmbedLinks"]
})
export class RemoveCommand extends PlayerCommand {
    protected override readonly slashOptions: ApplicationCommandOptionData[] = [
        {
            name: "position",
            description: "Position in the queue",
            type: ApplicationCommandOptionType.Integer,
            minValue: 1,
            required: true
        }
    ];

    public override async playerRun(ctx: VentiContext, dispatcher: Dispatcher): Promise<any> {
        const index = await PlayerCommand.pickUpcoming(ctx, dispatcher);
        if (index === null) return null;
        const [track] = dispatcher.queue.splice(index, 1);
        await ctx.send({
            embeds: [Util.createEmbed("success", `🗑️ **|** Removed ${track.displayLink} from the queue. Perhaps another day!`)]
        });
        return dispatcher.embedPlayer?.update();
    }
}
