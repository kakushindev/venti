import { ApplyOptions } from "@sapphire/decorators";
import type { Command } from "@sapphire/framework";
import type { ApplicationCommandOptionData, GuildBasedChannel, PermissionsString } from "discord.js";
import { ActionRowBuilder, ApplicationCommandOptionType, ButtonBuilder, ButtonStyle, inlineCode } from "discord.js";
import { prefix } from "../../config.js";
import type { VentiContext } from "../../structures/CommandContext.js";
import { VentiMessageContext } from "../../structures/CommandContext.js";
import { VentiCommand } from "../../structures/VentiCommand.js";
import { EmbedPlayer } from "../../utils/EmbedPlayer.js";
import { deleteMessage } from "../../utils/Messages.js";
import { Util } from "../../utils/Util.js";

// Reading the player back from the REST API needs the message history.
const requesterPermissions: PermissionsString[] = ["ViewChannel", "SendMessages", "EmbedLinks", "ReadMessageHistory"];

@ApplyOptions<Command.Options>({
    aliases: [],
    name: "set",
    preconditions: ["isInsideRequester"],
    description: "Customize bot's settings",
    requiredUserPermissions: ["ManageGuild"],
    requiredClientPermissions: ["EmbedLinks"]
})
export class SettingCommand extends VentiCommand {
    protected override readonly slashOptions: ApplicationCommandOptionData[] = [
        {
            name: "requester",
            type: ApplicationCommandOptionType.Subcommand,
            description: "Choose the text channel for song requests",
            options: [
                {
                    name: "channel",
                    type: ApplicationCommandOptionType.Channel,
                    description: "Text channel to use",
                    required: true
                }
            ]
        },
        {
            name: "removerequester",
            type: ApplicationCommandOptionType.Subcommand,
            description: "Stop using the song request channel"
        }
    ];

    public override async contextRun(ctx: VentiContext): Promise<any> {
        if (!(ctx instanceof VentiMessageContext)) await ctx.deferReply();
        const command = ctx instanceof VentiMessageContext ? (await ctx.args!.pickResult("string")).unwrapOr("").toLowerCase() : ctx.options.getSubcommand(true);
        switch (command) {
            case "requester":
                return this.setRequester(ctx);
            case "removerequester":
                return this.removeRequester(ctx);
            default:
                return ctx.send({
                    embeds: [Util.createEmbed("error", `Choose a setting: ${this.slashOptions.map(x => inlineCode(x.name)).join(", ")}.`, true)]
                });
        }
    }

    private async setRequester(ctx: VentiContext): Promise<any> {
        const channel = (
            ctx instanceof VentiMessageContext ? (await ctx.args!.pickResult("channel")).unwrapOr(null) : ctx.options.getChannel("channel", true)
        ) as GuildBasedChannel | null;
        if (!channel?.isTextBased() || channel.guildId !== ctx.guildId) {
            return ctx.send({
                embeds: [Util.createEmbed("error", "Please choose a **text channel** from this server.", true)]
            });
        }

        const data = await this.container.client.databases.guild.get(ctx.guildId);
        const current = await EmbedPlayer.resolveRequesterChannel(ctx.guild!, { channel: data.requester_channel, message: data.requester_message });
        if (current.channel) {
            return ctx.send({
                embeds: [Util.createEmbed("error", `I already take song requests in ${current.channel.toString()}. Use \`set removerequester\` first to move me.`, true)]
            });
        }

        const missing = channel.permissionsFor(ctx.client.user)?.missing(requesterPermissions) ?? requesterPermissions;
        if (missing.length > 0) {
            return ctx.send({
                embeds: [Util.createEmbed("error", `I need these permissions in ${channel.toString()}:\n${missing.map(x => `- ${Util.readablePermission(x)}`).join("\n")}`, true)]
            });
        }

        try {
            const message = await channel.send({
                embeds: [EmbedPlayer.generateDefaultEmbed(ctx.guild!, data.prefix ?? prefix)],
                components: [SettingCommand.createPlayerButtons()]
            });
            await this.container.client.databases.guild.setGuildRequester(ctx.guildId, channel.id, message.id);
        } catch (error) {
            this.container.logger.error(error);
            return ctx.send({
                embeds: [Util.createEmbed("error", `I couldn't set up the player: ${inlineCode((error as Error).message)}`, true)]
            });
        }
        return ctx.send({
            embeds: [Util.createEmbed("success", `My stage is set in ${channel.toString()}! Send a song name or a link there, and I'll play it.`, true)]
        });
    }

    private async removeRequester(ctx: VentiContext): Promise<any> {
        const { guild: settings } = this.container.client.databases;
        const data = await settings.fetchGuildRequester(ctx.guildId!);
        if (!data.channel || !data.message) {
            return ctx.send({
                embeds: [Util.createEmbed("error", "There is no song request channel in this server.", true)]
            });
        }
        const channel = ctx.guild!.channels.cache.get(data.channel);
        if (channel?.isTextBased()) await deleteMessage(channel, data.message);
        await settings.clearGuildRequester(ctx.guildId!);
        return ctx.send({
            embeds: [Util.createEmbed("success", "I packed up my stage. You can request songs with `play` in any channel again.", true)]
        });
    }

    private static createPlayerButtons(): ActionRowBuilder<ButtonBuilder> {
        const buttons: [id: string, emoji: string, style: ButtonStyle][] = [
            ["resumepause", "▶️", ButtonStyle.Secondary],
            ["skip", "⏭", ButtonStyle.Secondary],
            ["loop", "🔁", ButtonStyle.Secondary],
            ["stop", "⏹", ButtonStyle.Danger],
            ["shuffle", "🔀", ButtonStyle.Success]
        ];
        return new ActionRowBuilder<ButtonBuilder>().addComponents(
            buttons.map(([id, name, style]) => new ButtonBuilder().setCustomId(`player_${id}`).setEmoji({ name }).setStyle(style))
        );
    }
}
