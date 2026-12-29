import { ApplyOptions } from "@sapphire/decorators";
import type { Command } from "@sapphire/framework";
import type { ApplicationCommandOptionData } from "discord.js";
import { ApplicationCommandOptionType } from "discord.js";
import type { VentiContext } from "../../structures/CommandContext.js";
import { VentiMessageContext } from "../../structures/CommandContext.js";
import type { Dispatcher } from "../../structures/Dispatcher.js";
import { PlayerCommand } from "../../structures/VentiCommand.js";
import { Util } from "../../utils/Util.js";

@ApplyOptions<Command.Options>({
    aliases: [],
    name: "volume",
    description: "Change the volume of the music",
    preconditions: ["isPlayerPlaying", "memberInVoice", "memberVoiceJoinable", "memberInSameVoice"],
    requiredClientPermissions: ["EmbedLinks"]
})
export class VolumeCommand extends PlayerCommand {
    protected override readonly slashOptions: ApplicationCommandOptionData[] = [
        {
            name: "volume",
            description: "Volume to set (1 - 100)",
            type: ApplicationCommandOptionType.Integer,
            maxValue: 100,
            minValue: 1,
            required: true
        }
    ];

    public override async playerRun(ctx: VentiContext, dispatcher: Dispatcher): Promise<any> {
        const volume = ctx instanceof VentiMessageContext ? (await ctx.args!.pickResult("integer")).unwrapOr(null) : ctx.options.getInteger("volume", true);
        if (volume === null || volume < 1 || volume > 100) {
            return ctx.send({
                embeds: [Util.createEmbed("error", `The volume has to be a whole number from \`1\` to \`100\`. It is \`${dispatcher.player!.volume}\` right now.`, true)]
            });
        }
        await dispatcher.player?.setGlobalVolume(volume);
        await ctx.send({
            embeds: [Util.createEmbed("success", `🔊 **|** Volume set to **${volume}%**.`)]
        });
        return dispatcher.embedPlayer?.update();
    }
}
