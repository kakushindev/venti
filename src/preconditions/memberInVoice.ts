import type { CommandContext } from "@kakushin/command-context";
import { ContextPrecondition } from "@kakushin/command-context";
import { ApplyOptions } from "@sapphire/decorators";
import type { Precondition } from "@sapphire/framework";

@ApplyOptions<Precondition.Options>({
    name: "memberInVoice"
})
export class memberInVoice extends ContextPrecondition {
    public override contextRun(ctx: CommandContext): Precondition.Result {
        return ctx.member?.voice.channelId ? this.ok() : this.error({ message: "Join a voice channel first, I can't sing to an empty tavern!" });
    }
}
