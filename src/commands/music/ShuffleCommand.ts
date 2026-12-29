import { ApplyOptions } from "@sapphire/decorators";
import type { Command } from "@sapphire/framework";
import type { VentiContext } from "../../structures/CommandContext.js";
import type { Dispatcher } from "../../structures/Dispatcher.js";
import { PlayerCommand } from "../../structures/VentiCommand.js";
import { Util } from "../../utils/Util.js";

@ApplyOptions<Command.Options>({
    aliases: [],
    name: "shuffle",
    description: "Shuffle the upcoming songs",
    preconditions: ["isPlayerPlaying", "memberInVoice", "memberVoiceJoinable", "memberInSameVoice"],
    requiredClientPermissions: ["EmbedLinks"]
})
export class ShuffleCommand extends PlayerCommand {
    public override async playerRun(ctx: VentiContext, dispatcher: Dispatcher): Promise<any> {
        const { queueSize } = dispatcher.queue;
        if (queueSize < 2) {
            return ctx.send({
                embeds: [Util.createEmbed("error", "I need at least two upcoming songs to shuffle. Add some more with `play`!", true)]
            });
        }
        dispatcher.queue.shuffle();
        await dispatcher.embedPlayer?.update();
        return ctx.send({
            embeds: [Util.createEmbed("success", `🔀 **|** Shuffled **${queueSize}** songs. Let the wind decide what comes next!`)]
        });
    }
}
