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

    /** Finds the upcoming song someone chose, by its position or from the player. Returns its index in the queue. */
    protected static async pickUpcoming(ctx: VentiContext, dispatcher: Dispatcher): Promise<number | null> {
        const id = ctx instanceof VentiInteractionContext ? ctx.values.track : undefined;
        // The current song has index 0, so the position of an upcoming song equals its index.
        const index = id ? dispatcher.queue.findIndex(x => x.id === id) : ((await ctx.pickInteger("position")) ?? 0);
        if (index > 0 && index < dispatcher.queue.length) return index;
        await ctx.send({
            embeds: [Util.createEmbed("error", id ? "That song already left the queue." : `Choose a position from \`1\` to \`${dispatcher.queue.queueSize}\` in the queue.`, true)]
        });
        return null;
    }

    public abstract playerRun(ctx: VentiContext, dispatcher: Dispatcher): unknown;
}
