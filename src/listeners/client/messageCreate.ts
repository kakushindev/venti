import { ApplyOptions } from "@sapphire/decorators";
import type { MessageCommand, MessageCommandContext } from "@sapphire/framework";
import { Events, Listener } from "@sapphire/framework";
import type { Message } from "discord.js";
import { hasMessageContent, prefix } from "../../config.js";
import { EmbedPlayer } from "../../utils/EmbedPlayer.js";

@ApplyOptions<Listener.Options>({
    event: "messageCreate"
})
export class MessageCreateListener extends Listener {
    public constructor(context: Listener.LoaderContext, options: Listener.Options) {
        super(context, options);
    }

    public async run(message: Message): Promise<any> {
        // Without its content, a request would be deleted but never played.
        if (!hasMessageContent) return null;
        if (!message.inGuild() || message.author.id === message.client.user.id) return null;

        const data = await this.container.client.prisma.orm.public.guilds.where({ id: message.guildId, requester_channel: message.channelId }).first();
        if (!data) return null;

        const requester = await EmbedPlayer.resolveRequesterChannel(message.guild, { channel: data.requester_channel, message: data.requester_message });
        if (!requester.message) return null;

        if (message.deletable) await message.delete().catch(() => null);
        if (message.author.bot || message.content.startsWith(data.prefix ?? prefix) || message.content.startsWith(prefix)) return null;

        const command = this.container.stores.get("commands").get("play") as MessageCommand;
        const preconditionsResult = await command.preconditions.messageRun(message, command, { message, command });
        const context: MessageCommandContext = {
            commandName: "play",
            commandPrefix: prefix,
            prefix
        };
        if (preconditionsResult.isErr()) {
            return message.client.emit(Events.MessageCommandDenied, preconditionsResult.unwrapErr(), { context, command, message, parameters: message.content });
        }
        return command.messageRun(message, await command.messagePreParse(message, message.content, context), context);
    }
}
