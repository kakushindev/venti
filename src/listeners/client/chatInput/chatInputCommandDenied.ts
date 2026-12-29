import type { ChatInputCommandDeniedPayload, Events, UserError } from "@sapphire/framework";
import { Listener } from "@sapphire/framework";
import { VentiInteractionContext } from "../../../structures/CommandContext.js";
import { createDeniedEmbed } from "../../../utils/DeniedEmbed.js";

export class ChatInputCommandDeniedListener extends Listener<typeof Events.ChatInputCommandDenied> {
    public override async run(error: UserError, { interaction }: ChatInputCommandDeniedPayload): Promise<void> {
        const embed = createDeniedEmbed(error);
        if (!embed) return;
        const ctx = new VentiInteractionContext(interaction);
        ctx.transient = true;
        await ctx.send({ embeds: [embed] });
    }
}
