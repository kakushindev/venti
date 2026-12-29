import { ApplyOptions } from "@sapphire/decorators";
import type { Command } from "@sapphire/framework";
import type { ApplicationCommandOptionData } from "discord.js";
import { ApplicationCommandOptionType } from "discord.js";
import type { VentiContext } from "../../structures/CommandContext.js";
import { VentiMessageContext } from "../../structures/CommandContext.js";
import type { Dispatcher } from "../../structures/Dispatcher.js";
import { PlayerCommand } from "../../structures/VentiCommand.js";
import { Util } from "../../utils/Util.js";

const durationPattern = /^[0-5]?\d(?::[0-5]\d){1,2}$/u;

@ApplyOptions<Command.Options>({
    aliases: [],
    name: "seek",
    description: "Jump to a specific time in the current song",
    detailedDescription: {
        usage: "{prefix}seek [mm:ss]"
    },
    preconditions: ["isPlayerPlaying", "memberInVoice", "memberVoiceJoinable", "memberInSameVoice"],
    requiredClientPermissions: ["EmbedLinks"]
})
export class SeekCommand extends PlayerCommand {
    protected override readonly slashOptions: ApplicationCommandOptionData[] = [
        {
            name: "time",
            description: "Time to jump to, for example 2:11",
            type: ApplicationCommandOptionType.String,
            required: true
        }
    ];

    public override async playerRun(ctx: VentiContext, dispatcher: Dispatcher): Promise<any> {
        const duration = ctx instanceof VentiMessageContext ? (await ctx.args!.pickResult("string")).unwrapOr(null) : ctx.options.getString("time", true);

        if (!duration || !durationPattern.test(duration)) {
            return ctx.send({
                embeds: [Util.createEmbed("error", "I can't read that time. Write it as `mm:ss` or `hh:mm:ss`, for example `2:11`.", true)]
            });
        }

        const { info, displayDuration, displayLink } = dispatcher.queue.currentTrack!;
        if (!info.isSeekable) {
            return ctx.send({
                embeds: [Util.createEmbed("error", `I can't jump around in ${displayLink}, this one only flows forward.`, true)]
            });
        }

        const position = Util.durationToMS(duration);
        if (position > info.length) {
            return ctx.send({
                embeds: [Util.createEmbed("error", `${displayLink} is only \`${displayDuration}\` long, so I can't jump to \`${duration}\`.`, true)]
            });
        }

        await dispatcher.player?.seekTo(position);
        return ctx.send({
            embeds: [Util.createEmbed("success", `⏩ **|** Jumped to \`${duration}\` of \`${displayDuration}\`. Riding the wind is so much faster!`)]
        });
    }
}
