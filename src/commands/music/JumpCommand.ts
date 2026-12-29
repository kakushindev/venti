import { ApplyOptions } from "@sapphire/decorators";
import type { Command } from "@sapphire/framework";
import type { ApplicationCommandOptionData } from "discord.js";
import { ApplicationCommandOptionType } from "discord.js";
import type { VentiContext } from "../../structures/CommandContext.js";
import type { Dispatcher } from "../../structures/Dispatcher.js";
import { PlayerCommand } from "../../structures/VentiCommand.js";

@ApplyOptions<Command.Options>({
    aliases: [],
    name: "jump",
    description: "Skip straight to a song in the queue",
    preconditions: ["isPlayerPlaying", "memberInVoice", "memberVoiceJoinable", "memberInSameVoice"],
    requiredClientPermissions: ["EmbedLinks"]
})
export class JumpCommand extends PlayerCommand {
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
        dispatcher.queue.splice(1, 0, track);
        await dispatcher.embedPlayer?.update();
        // The song is next now. Skipping goes through the command, so a vote is still needed where it applies.
        return (this.store.get("skip") as PlayerCommand).playerRun(ctx, dispatcher);
    }
}
