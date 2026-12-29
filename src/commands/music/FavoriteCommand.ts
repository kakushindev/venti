import { ApplyOptions } from "@sapphire/decorators";
import type { Command } from "@sapphire/framework";
import type { VentiContext } from "../../structures/CommandContext.js";
import type { Dispatcher } from "../../structures/Dispatcher.js";
import { PlayerCommand } from "../../structures/VentiCommand.js";
import { Util } from "../../utils/Util.js";

@ApplyOptions<Command.Options>({
    aliases: [],
    name: "favorite",
    description: "Save the current song to your favorites, or remove it",
    cooldownLimit: 5,
    preconditions: ["isPlayerPlaying"],
    requiredClientPermissions: ["EmbedLinks"]
})
export class FavoriteCommand extends PlayerCommand {
    public override async playerRun(ctx: VentiContext, dispatcher: Dispatcher): Promise<any> {
        const { track, displayLink } = dispatcher.queue.currentTrack!;
        const result = await this.container.client.databases.favorites.toggle(ctx.author.id, track);
        if (result === "full") {
            return ctx.send({
                embeds: [Util.createEmbed("error", "Your songbook is full! Remove a song with `favorites remove` first.", true)]
            });
        }
        return ctx.send({
            embeds: [
                Util.createEmbed(
                    "success",
                    result === "added" ? `❤️ **|** Saved ${displayLink} to your favorites. A fine choice!` : `💔 **|** Removed ${displayLink} from your favorites.`
                )
            ]
        });
    }
}
