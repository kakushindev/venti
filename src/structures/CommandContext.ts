import type { CommandContext } from "@kakushin/command-context";
import { CommandInteractionCommandContext, MessageCommandContext } from "@kakushin/command-context";
import type { MessageOptions } from "@sapphire/plugin-editable-commands";
import { send } from "@sapphire/plugin-editable-commands";
import type { InteractionEditReplyOptions, InteractionReplyOptions, Message, MessageComponentInteraction, ModalSubmitInteraction } from "discord.js";
import { ChatInputCommandInteraction, MessageFlags } from "discord.js";
import { expireMessage } from "../utils/Messages.js";

type SendOptions = Parameters<CommandContext["send"]>[0];
export type PlayerInteraction = ChatInputCommandInteraction | MessageComponentInteraction | ModalSubmitInteraction;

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

    /** Arguments of a message have an order instead of a name. */
    public async pickString(_name: string): Promise<string | null> {
        return (await this.args!.pickResult("string")).unwrapOr(null);
    }

    public async restString(_name: string): Promise<string | null> {
        return (await this.args!.restResult("string")).unwrapOr(null);
    }

    public async pickInteger(_name: string): Promise<number | null> {
        return (await this.args!.pickResult("integer")).unwrapOr(null);
    }

    public async pickSubcommand(): Promise<string> {
        return (await this.pickString("subcommand"))?.toLowerCase() ?? "";
    }
}

export class VentiInteractionContext extends CommandInteractionCommandContext {
    /** Replies in the requester channel must not pile up below the player, so only the user sees them. */
    public transient = isRequesterChannel(this);

    /** @param values Options of commands started from the player, whose interactions don't have any. */
    public constructor(
        interaction: PlayerInteraction,
        public readonly values: Readonly<Record<string, string | undefined>> = {}
    ) {
        super(interaction as ChatInputCommandInteraction);
    }

    /** Accepts a press on the player without a reply, for actions already visible there. Returns false for commands. */
    public async acknowledge(): Promise<boolean> {
        const { interaction } = this;
        if (interaction instanceof ChatInputCommandInteraction || interaction.isModalSubmit()) return false;
        await interaction.deferUpdate();
        return true;
    }

    public async defer(): Promise<void> {
        await this.deferReply(this.isPrivate ? { flags: MessageFlags.Ephemeral } : {});
    }

    public override async send(options: SendOptions, _fetchReply?: true): Promise<Message> {
        const { interaction } = this;
        const payload = (typeof options === "string" ? { content: options } : { ...options }) as InteractionReplyOptions;
        // deferUpdate() leaves `ephemeral` empty. Editing the reply would then overwrite the player itself.
        if (interaction.deferred && !interaction.replied && interaction.ephemeral !== null) {
            return interaction.editReply(payload as InteractionEditReplyOptions);
        }
        if (this.isPrivate) payload.flags = MessageFlags.Ephemeral;
        if (interaction.deferred || interaction.replied) return interaction.followUp(payload);
        const response = await interaction.reply({ ...payload, withResponse: true });
        return response.resource!.message!;
    }

    public pickString(name: string): Promise<string | null> {
        return Promise.resolve(this.values[name] ?? this.commandOptions?.getString(name) ?? null);
    }

    public restString(name: string): Promise<string | null> {
        return this.pickString(name);
    }

    public pickInteger(name: string): Promise<number | null> {
        return Promise.resolve(this.commandOptions?.getInteger(name) ?? null);
    }

    public pickSubcommand(): Promise<string> {
        return Promise.resolve(this.values.subcommand ?? this.commandOptions?.getSubcommand(false) ?? "");
    }

    private get interaction(): PlayerInteraction {
        return this.data.context;
    }

    private get commandOptions(): ChatInputCommandInteraction["options"] | null {
        return this.interaction instanceof ChatInputCommandInteraction ? this.interaction.options : null;
    }

    private get isPrivate(): boolean {
        return this.transient || !(this.interaction instanceof ChatInputCommandInteraction);
    }
}

export type VentiContext = VentiInteractionContext | VentiMessageContext;
