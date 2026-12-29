import { ApplyOptions } from "@sapphire/decorators";
import type { Command } from "@sapphire/framework";
import type { VentiContext } from "../../structures/CommandContext.js";
import { VentiInteractionContext } from "../../structures/CommandContext.js";
import type { Dispatcher } from "../../structures/Dispatcher.js";
import { PlayerCommand } from "../../structures/VentiCommand.js";
import { Util } from "../../utils/Util.js";

@ApplyOptions<Command.Options>({
    aliases: [],
    name: "resume",
    description: "Resume the current song",
    preconditions: ["isPlayerPlaying", "memberInVoice", "memberVoiceJoinable", "memberInSameVoice"],
    requiredClientPermissions: ["EmbedLinks"]
})
export class ResumeCommand extends PlayerCommand {
    public override async playerRun(ctx: VentiContext, dispatcher: Dispatcher): Promise<void> {
        const isButton = ctx instanceof VentiInteractionContext && (await ctx.acknowledgeButton());
        if (!dispatcher.player?.paused) {
            if (isButton) return;
            await ctx.send({
                embeds: [Util.createEmbed("error", "The music is already playing. Lend it your ear!", true)]
            });
            return;
        }
        await dispatcher.player.setPaused(false);
        await dispatcher.embedPlayer?.update();
        if (isButton) return;
        await ctx.send({
            embeds: [Util.createEmbed("success", "▶️ **|** Resumed the music. Now, where were we?")]
        });
    }
}
