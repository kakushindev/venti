import { ApplyOptions } from "@sapphire/decorators";
import type { Command } from "@sapphire/framework";
import type { VentiContext } from "../../structures/CommandContext.js";
import type { Dispatcher } from "../../structures/Dispatcher.js";
import type { Track } from "../../structures/Track.js";
import { PlayerCommand } from "../../structures/VentiCommand.js";
import { Util } from "../../utils/Util.js";

@ApplyOptions<Command.Options>({
    aliases: [],
    name: "back",
    description: "Go back to the previous song",
    preconditions: ["isPlayerPlaying", "memberInVoice", "memberVoiceJoinable", "memberInSameVoice"],
    requiredClientPermissions: ["EmbedLinks"]
})
export class BackCommand extends PlayerCommand {
    public override async playerRun(ctx: VentiContext, dispatcher: Dispatcher): Promise<any> {
        const previous = dispatcher.queue.previousTrack as Track | undefined;
        if (!previous) {
            return ctx.send({
                embeds: [Util.createEmbed("error", "There is no previous song to go back to yet.", true)]
            });
        }

        await ctx.send({
            embeds: [Util.createEmbed("success", `⏮ **|** Going back to ${previous.displayLink}. An encore, then!`)]
        });

        dispatcher.queue.splice(1, 0, previous);
        return dispatcher.player?.stopTrack();
    }
}
