import { ApplyOptions } from "@sapphire/decorators";
import type { ChatInputCommandDeniedPayload } from "@sapphire/framework";
import { Events, Listener } from "@sapphire/framework";
import type { ChatInputCommandInteraction, Interaction, MessageComponentInteraction, ModalSubmitInteraction } from "discord.js";
import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from "discord.js";
import { VentiInteractionContext } from "../../structures/CommandContext.js";
import type { Dispatcher } from "../../structures/Dispatcher.js";
import { LoopType } from "../../structures/Dispatcher.js";
import type { VentiCommand } from "../../structures/VentiCommand.js";
import { createRequestModal } from "../../utils/PlayerPanel.js";
import { Util } from "../../utils/Util.js";

type PlayerInteraction = MessageComponentInteraction<"cached"> | ModalSubmitInteraction<"cached">;

const nextLoopMode = { [LoopType.NONE]: "queue", [LoopType.ALL]: "track", [LoopType.ONE]: "disable" };

/** Runs commands from the player. Its custom IDs look like `player_<action>` or `player_<action>_<argument>`. */
@ApplyOptions<Listener.Options>({
    event: "interactionCreate"
})
export class InteractionCreateListener extends Listener {
    public constructor(context: Listener.LoaderContext, options: Listener.Options) {
        super(context, options);
    }

    public async run(interaction: Interaction): Promise<any> {
        if ((!interaction.isMessageComponent() && !interaction.isModalSubmit()) || !interaction.inCachedGuild()) return null;
        const [prefix, action, argument] = interaction.customId.split("_");
        if (prefix !== "player") return null;

        if (interaction.isModalSubmit()) {
            const [source] = interaction.fields.getStringSelectValues("source");
            return this.runCommand(interaction, "play", { query: interaction.fields.getTextInputValue("query"), source });
        }

        const dispatcher = this.container.client.shoukaku.queue.get(interaction.guildId);
        const selected = interaction.isStringSelectMenu() ? interaction.values[0] : undefined;
        switch (action) {
            case "resumepause":
                return this.runCommand(interaction, dispatcher?.player?.paused ? "resume" : "pause");
            case "loop":
                return this.runCommand(interaction, "loop", { subcommand: nextLoopMode[dispatcher?.loopState ?? LoopType.NONE] });
            case "volumedown":
                return this.runCommand(interaction, "volume", { step: "-10" });
            case "volumeup":
                return this.runCommand(interaction, "volume", { step: "10" });
            case "filter":
                return this.runCommand(interaction, "filter", { preset: selected });
            case "jump":
            case "remove":
                return this.runCommand(interaction, action, { track: argument });
            case "queue":
                return this.chooseAction(interaction, dispatcher, selected);
            case "add":
                return (await this.canRun(interaction, "play")) ? interaction.showModal(createRequestModal()) : null;
            default:
                return this.runCommand(interaction, action);
        }
    }

    private async runCommand(interaction: PlayerInteraction, name: string, values: Record<string, string | undefined> = {}): Promise<any> {
        if (!(await this.canRun(interaction, name))) return null;
        const ctx = new VentiInteractionContext(interaction, values);
        try {
            return await this.getCommand(name)!.contextRun(ctx);
        } catch (error) {
            this.container.logger.error(error);
            return ctx.send({ embeds: [Util.createEmbed("error", Util.commandErrorMessage, true)] });
        }
    }

    /** Runs the preconditions of a command, and tells the user when one of them fails. */
    private async canRun(interaction: PlayerInteraction, name: string): Promise<boolean> {
        const command = this.getCommand(name);
        if (!command) return false;
        const result = await command.preconditions.chatInputRun(interaction as unknown as ChatInputCommandInteraction, command, { command });
        if (result.isOk()) return true;
        this.container.client.emit(Events.ChatInputCommandDenied, result.unwrapErr(), { command, interaction } as unknown as ChatInputCommandDeniedPayload);
        return false;
    }

    /** Asks what to do with a song chosen from the queue. */
    private async chooseAction(interaction: PlayerInteraction, dispatcher: Dispatcher | undefined, id: string | undefined): Promise<any> {
        if (!(await this.canRun(interaction, "jump"))) return null;
        const ctx = new VentiInteractionContext(interaction);
        const track = dispatcher?.queue.queued.find(x => x.id === id);
        if (!track) return ctx.send({ embeds: [Util.createEmbed("error", "That song already left the queue.", true)] });
        return ctx.send({
            embeds: [Util.createEmbed("info", `🎼 **|** What shall I do with ${track.displayLink}?`)],
            components: [
                new ActionRowBuilder<ButtonBuilder>().addComponents(
                    new ButtonBuilder().setCustomId(`player_jump_${track.id}`).setEmoji({ name: "⏭" }).setLabel("Play now").setStyle(ButtonStyle.Primary),
                    new ButtonBuilder().setCustomId(`player_remove_${track.id}`).setEmoji({ name: "🗑️" }).setLabel("Remove").setStyle(ButtonStyle.Danger)
                )
            ]
        });
    }

    private getCommand(name: string): VentiCommand | undefined {
        return this.container.stores.get("commands").get(name) as VentiCommand | undefined;
    }
}
