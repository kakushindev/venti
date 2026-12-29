import type { CommandContext } from "@kakushin/command-context";
import { CommandInteractionCommandContext, MessageCommandContext } from "@kakushin/command-context";
import type { MessageOptions } from "@sapphire/plugin-editable-commands";
import { send } from "@sapphire/plugin-editable-commands";
import type { ChatInputCommandInteraction, InteractionReplyOptions, Message } from "discord.js";
import { ButtonInteraction, MessageFlags } from "discord.js";
import { expireMessage } from "../utils/Messages.js";

type SendOptions = Parameters<CommandContext["send"]>[0];

function isRequesterChannel(ctx: CommandContext): boolean {
    return ctx.client.shoukaku.queue.get(ctx.guildId!)?.embedPlayer?.textChannel?.id === ctx.channelId;
}

export class VentiMessageContext extends MessageCommandContext {
    /** Replies in the requester channel must not pile up below the player, so they are removed shortly after. */
    public transient = isRequesterChannel(this);

    /** Edits the previous response when the user edited their command. */
    public override async send(options: SendOptions): Promise<Message> {
        const message = await send(this.data.context, options as MessageOptions);
        if (this.transient) expireMessage(message);
        return message;
    }
}

export class VentiInteractionContext extends CommandInteractionCommandContext {
    /** Replies in the requester channel must not pile up below the player, so only the user sees them. */
    public transient = isRequesterChannel(this);

    /** Accepts a button press without a reply, for actions already visible on the player. Returns false for commands. */
    public async acknowledgeButton(): Promise<boolean> {
        const interaction = this.data.context as ButtonInteraction | ChatInputCommandInteraction;
        if (!(interaction instanceof ButtonInteraction)) return false;
        await interaction.deferUpdate();
        return true;
    }

    public override async send(options: SendOptions, fetchReply?: true): Promise<Message> {
        // The player buttons run commands too, and CommandContext would answer those with a regular channel message.
        const interaction = this.data.context as ButtonInteraction | ChatInputCommandInteraction;
        const isButton = interaction instanceof ButtonInteraction;
        // Visibility of a deferred reply was already decided when deferring.
        if (!isButton && interaction.deferred) return super.send(options, fetchReply);

        const payload = (typeof options === "string" ? { content: options } : { ...options }) as InteractionReplyOptions;
        if (this.transient || isButton) payload.flags = MessageFlags.Ephemeral;
        if (!isButton) return super.send(payload, fetchReply);
        if (interaction.deferred || interaction.replied) return interaction.followUp(payload);
        const response = await interaction.reply({ ...payload, withResponse: true });
        return response.resource!.message!;
    }
}

export type VentiContext = VentiInteractionContext | VentiMessageContext;
