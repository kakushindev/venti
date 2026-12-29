import type { Events, MessageCommandDeniedPayload, UserError } from "@sapphire/framework";
import { Listener } from "@sapphire/framework";
import { VentiMessageContext } from "../../../structures/CommandContext.js";
import { createDeniedEmbed } from "../../../utils/DeniedEmbed.js";

export class MessageCommandDeniedListener extends Listener<typeof Events.MessageCommandDenied> {
    public override async run(error: UserError, { message }: MessageCommandDeniedPayload): Promise<void> {
        const embed = createDeniedEmbed(error);
        if (!embed || !message.inGuild()) return;

        const requester = await this.container.client.databases.guild.fetchGuildRequester(message.guildId);
        const ctx = new VentiMessageContext(message);
        ctx.transient = requester.channel === message.channelId;

        const canEmbed = message.channel.permissionsFor(message.client.user)?.has("EmbedLinks");
        await ctx.send(canEmbed ? { embeds: [embed] } : { content: embed.data.description!, allowedMentions: { parse: [] } });
    }
}
