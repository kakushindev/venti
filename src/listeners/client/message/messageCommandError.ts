import type { Events, MessageCommandErrorPayload } from "@sapphire/framework";
import { Listener } from "@sapphire/framework";
import { VentiMessageContext } from "../../../structures/CommandContext.js";
import { Util } from "../../../utils/Util.js";

// The error itself is logged by the default listener of the framework.
export class MessageCommandErrorListener extends Listener<typeof Events.MessageCommandError> {
    public override async run(_error: unknown, { message }: MessageCommandErrorPayload): Promise<void> {
        await new VentiMessageContext(message).send({ embeds: [Util.createEmbed("error", Util.commandErrorMessage, true)] });
    }
}
