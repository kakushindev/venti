import { ApplyOptions } from "@sapphire/decorators";
import type { Command } from "@sapphire/framework";
import type { VentiContext } from "../../structures/CommandContext.js";
import { RequestCommand } from "../../structures/RequestCommand.js";
import { Util } from "../../utils/Util.js";

@ApplyOptions<Command.Options>({
    aliases: [],
    name: "playfavorites",
    description: "Add all your favorite songs to the queue",
    preconditions: ["isNodeAvailable", "memberInVoice", "memberVoiceJoinable", "memberInSameVoice"],
    requiredClientPermissions: ["EmbedLinks"]
})
export class PlayFavoritesCommand extends RequestCommand {
    public override async contextRun(ctx: VentiContext): Promise<any> {
        if (!(await this.prepare(ctx))) return null;
        const tracks = await this.container.client.databases.favorites.list(ctx.author.id);
        if (tracks.length === 0) {
            return ctx.send({
                embeds: [Util.createEmbed("error", "Your songbook is still empty. Use `favorite` while a song is playing to save it!", true)]
            });
        }
        return this.enqueue(ctx, tracks, `Favorites of ${ctx.author.username}`);
    }
}
