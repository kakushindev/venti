import type { ChatInputCommandErrorPayload, Events } from "@sapphire/framework";
import { Listener } from "@sapphire/framework";
import { VentiInteractionContext } from "../../../structures/CommandContext.js";
import { Util } from "../../../utils/Util.js";

// The error itself is logged by the default listener of the framework.
export class ChatInputCommandErrorListener extends Listener<typeof Events.ChatInputCommandError> {
    public override async run(_error: unknown, { interaction }: ChatInputCommandErrorPayload): Promise<void> {
        const ctx = new VentiInteractionContext(interaction);
        ctx.transient = true;
        await ctx.send({ embeds: [Util.createEmbed("error", Util.commandErrorMessage, true)] });
    }
}
