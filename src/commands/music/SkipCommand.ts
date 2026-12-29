import { ApplyOptions } from "@sapphire/decorators";
import type { Command } from "@sapphire/framework";
import type { VentiContext } from "../../structures/CommandContext.js";
import type { Dispatcher } from "../../structures/Dispatcher.js";
import { PlayerCommand } from "../../structures/VentiCommand.js";
import { Util } from "../../utils/Util.js";

@ApplyOptions<Command.Options>({
    aliases: [],
    name: "skip",
    description: "Skip the current song",
    preconditions: ["isPlayerPlaying", "memberInVoice", "memberVoiceJoinable", "memberInSameVoice"],
    requiredClientPermissions: ["EmbedLinks"]
})
export class SkipCommand extends PlayerCommand {
    public override async playerRun(ctx: VentiContext, dispatcher: Dispatcher): Promise<any> {
        const track = dispatcher.queue.currentTrack!;
        const data = await this.container.client.databases.guild.get(ctx.guildId!);
        const isDJ = data.dj_state && ctx.member!.roles.cache.some(x => data.dj_roles?.includes(x.id));
        const listeners = dispatcher.listeners.length;
        if (!isDJ && listeners > 3 && track.requester !== ctx.author.id) {
            if (dispatcher.votes.includes(ctx.author.id)) {
                return ctx.send({
                    embeds: [Util.createEmbed("error", "You already voted to skip this song. Convince the others with a good tune!", true)]
                });
            }
            dispatcher.votes.push(ctx.author.id);
            const needed = Math.round(listeners * 0.4);
            if (dispatcher.votes.length < needed) {
                return ctx.send({
                    embeds: [Util.createEmbed("info", `🗳️ **|** Vote counted! \`${dispatcher.votes.length}/${needed}\` votes to skip ${track.displayLink}.`)]
                });
            }
        }
        await ctx.send({
            embeds: [Util.createEmbed("success", `⏭ **|** Skipped ${track.displayLink}. On to the next verse!`)]
        });
        return dispatcher.player?.stopTrack();
    }
}
