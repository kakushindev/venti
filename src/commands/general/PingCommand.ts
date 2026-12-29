import { ApplyOptions } from "@sapphire/decorators";
import type { Command } from "@sapphire/framework";
import type { VentiContext } from "../../structures/CommandContext.js";
import { VentiCommand } from "../../structures/VentiCommand.js";
import { Util } from "../../utils/Util.js";

@ApplyOptions<Command.Options>({
    aliases: [],
    name: "ping",
    preconditions: ["isInsideRequester"],
    description: "Shows the current ping of the bot",
    requiredClientPermissions: ["EmbedLinks"]
})
export class PingCommand extends VentiCommand {
    public override async contextRun(ctx: VentiContext): Promise<void> {
        const message = await ctx.send({ embeds: [Util.createEmbed("info", "🍃 **|** Sending a breeze to Discord and back...")] }, true);
        const latency = message.createdTimestamp - ctx.createdTimestamp;
        const heartbeat = this.container.client.ws.ping;
        await message.edit({
            embeds: [
                Util.createEmbed("info", PingCommand.describe(latency))
                    .setAuthor({ name: "🏓 Pong!", iconURL: ctx.client.user.displayAvatarURL() })
                    .setColor(PingCommand.getColor(latency))
                    .addFields(
                        { name: "📶 Response time", value: `\`${latency}\` ms`, inline: true },
                        // -1 until the first heartbeat is acknowledged
                        { name: "🌐 WebSocket", value: heartbeat < 0 ? "Measuring..." : `\`${heartbeat.toFixed(0)}\` ms`, inline: true }
                    )
                    .setFooter({ text: `Requested by ${ctx.author.username}`, iconURL: ctx.author.displayAvatarURL() })
                    .setTimestamp()
            ]
        });
    }

    private static describe(ms: number): string {
        if (ms <= 200) return "Swift as the wind over Windrise!";
        if (ms <= 500) return "A gentle breeze today.";
        return "The wind is a little lazy right now...";
    }

    private static getColor(ms: number): number {
        if (ms <= 200) return 0x0bc700;
        if (ms <= 500) return 0xe5ed02;
        return 0xff0d00;
    }
}
