import type { CommandContext } from "@kakushin/command-context";
import { ContextPrecondition } from "@kakushin/command-context";
import { ApplyOptions } from "@sapphire/decorators";
import type { Precondition } from "@sapphire/framework";
import { EmbedPlayer } from "../utils/EmbedPlayer.js";

@ApplyOptions<Precondition.Options>({
    name: "isInsideRequester"
})
export class isInsideRequester extends ContextPrecondition {
    public override async contextRun(ctx: CommandContext): Precondition.AsyncResult {
        const data = await ctx.client.databases.guild.fetchGuildRequester(ctx.guildId!);
        if (data.channel !== ctx.channelId) return this.ok();
        const requester = await EmbedPlayer.resolveRequesterChannel(ctx.guild!, data);
        return requester.channel ? this.error({ message: "This channel is only for song requests, please use that command elsewhere." }) : this.ok();
    }
}
