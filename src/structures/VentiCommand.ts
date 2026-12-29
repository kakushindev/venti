import { ContextCommand } from "@kakushin/command-context";
import type { ApplicationCommandRegistry, Args } from "@sapphire/framework";
import { RegisterBehavior } from "@sapphire/framework";
import type { ApplicationCommandOptionData, ChatInputCommandInteraction, Message } from "discord.js";
import { devGuilds, isDev } from "../config.js";
import { Util } from "../utils/Util.js";
import type { VentiContext } from "./CommandContext.js";
import { VentiInteractionContext, VentiMessageContext } from "./CommandContext.js";
import type { Dispatcher } from "./Dispatcher.js";

export abstract class VentiCommand extends ContextCommand {
    protected readonly slashOptions: ApplicationCommandOptionData[] = [];

    public override registerApplicationCommands(registry: ApplicationCommandRegistry): void {
        registry.registerChatInputCommand(
            {
                name: this.name,
                description: this.description,
                options: this.slashOptions
            },
            {
                registerCommandIfMissing: true,
                guildIds: isDev ? devGuilds : [],
                behaviorWhenNotIdentical: RegisterBehavior.Overwrite
            }
        );
    }

    public override messageRun(message: Message, args: Args): unknown {
        return this.contextRun(new VentiMessageContext(message, args));
    }

    public override chatInputRun(interaction: ChatInputCommandInteraction): unknown {
        return this.contextRun(new VentiInteractionContext(interaction));
    }

    public abstract override contextRun(ctx: VentiContext): unknown;
}

/** A command that controls the running player. */
export abstract class PlayerCommand extends VentiCommand {
    public override contextRun(ctx: VentiContext): unknown {
        // memberInSameVoice drops an abandoned player, so it can be gone even after isPlayerPlaying passed.
        const dispatcher = this.container.client.shoukaku.queue.get(ctx.guildId!);
        if (!dispatcher) {
            return ctx.send({
                embeds: [Util.createEmbed("error", "Nothing is playing right now. Request a song with `play` and I'll tune my lyre!", true)]
            });
        }
        return this.playerRun(ctx, dispatcher);
    }

    public abstract playerRun(ctx: VentiContext, dispatcher: Dispatcher): unknown;
}
