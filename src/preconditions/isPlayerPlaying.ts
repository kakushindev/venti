import type { CommandContext } from "@kakushin/command-context";
import { ContextPrecondition } from "@kakushin/command-context";
import { ApplyOptions } from "@sapphire/decorators";
import type { Precondition } from "@sapphire/framework";

@ApplyOptions<Precondition.Options>({
    name: "isPlayerPlaying"
})
export class isPlayerPlaying extends ContextPrecondition {
    public override contextRun(ctx: CommandContext): Precondition.Result {
        return ctx.client.shoukaku.queue.get(ctx.guildId!)?.player?.track
            ? this.ok()
            : this.error({ message: "Nothing is playing right now. Request a song with `play` and I'll tune my lyre!" });
    }
}
