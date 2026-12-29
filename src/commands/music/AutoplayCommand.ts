import { ApplyOptions } from "@sapphire/decorators";
import type { Command } from "@sapphire/framework";
import type { VentiContext } from "../../structures/CommandContext.js";
import { VentiInteractionContext } from "../../structures/CommandContext.js";
import type { Dispatcher } from "../../structures/Dispatcher.js";
import { PlayerCommand } from "../../structures/VentiCommand.js";
import { Util } from "../../utils/Util.js";

@ApplyOptions<Command.Options>({
    aliases: [],
    name: "autoplay",
    description: "Keep playing similar songs when the queue ends",
    cooldownLimit: 5,
    preconditions: ["isPlayerPlaying", "memberInVoice", "memberVoiceJoinable", "memberInSameVoice"],
    requiredClientPermissions: ["EmbedLinks"]
})
export class AutoplayCommand extends PlayerCommand {
    public override async playerRun(ctx: VentiContext, dispatcher: Dispatcher): Promise<any> {
        dispatcher.autoplay = !dispatcher.autoplay;
        const acknowledged = ctx instanceof VentiInteractionContext && (await ctx.acknowledge());
        if (!acknowledged) {
            await ctx.send({
                embeds: [
                    Util.createEmbed(
                        "success",
                        dispatcher.autoplay
                            ? "♾️ **|** Autoplay is on. When the queue ends, I'll follow the wind to a similar song!"
                            : "♾️ **|** Autoplay is off. I'll rest when the queue ends."
                    )
                ]
            });
        }
        return dispatcher.embedPlayer?.update();
    }
}
