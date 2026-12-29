import { ApplyOptions } from "@sapphire/decorators";
import type { Command } from "@sapphire/framework";
import type { VentiContext } from "../../structures/CommandContext.js";
import type { Dispatcher } from "../../structures/Dispatcher.js";
import { PlayerCommand } from "../../structures/VentiCommand.js";
import { Util } from "../../utils/Util.js";

@ApplyOptions<Command.Options>({
    aliases: [],
    name: "stop",
    description: "Stop the music and clear the queue",
    preconditions: ["isPlayerPlaying", "memberInVoice", "memberVoiceJoinable", "memberInSameVoice"],
    requiredClientPermissions: ["EmbedLinks"]
})
export class StopCommand extends PlayerCommand {
    public override async playerRun(ctx: VentiContext, dispatcher: Dispatcher): Promise<any> {
        dispatcher.destroy();
        return ctx.send({
            embeds: [Util.createEmbed("success", "⏹ **|** Stopped the music and cleared the queue. Until the next song, my friend!")]
        });
    }
}
