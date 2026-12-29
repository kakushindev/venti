import type { CommandContext } from "@kakushin/command-context";
import { ContextPrecondition } from "@kakushin/command-context";
import { ApplyOptions } from "@sapphire/decorators";
import type { Precondition } from "@sapphire/framework";

@ApplyOptions<Precondition.Options>({
    name: "isNodeAvailable"
})
export class isNodeAvailable extends ContextPrecondition {
    public override contextRun(ctx: CommandContext): Precondition.Result {
        return ctx.client.shoukaku.getIdealNode() ? this.ok() : this.error({ message: "My lyre is out of tune: no music server is available right now. Please try again later." });
    }
}
