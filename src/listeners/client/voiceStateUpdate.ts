import { setTimeout, clearTimeout } from "node:timers";
import { ApplyOptions } from "@sapphire/decorators";
import { Listener } from "@sapphire/framework";
import type { Collection, GuildMember, Snowflake, VoiceChannel, VoiceState } from "discord.js";
import { deleteQueueTimeout } from "../../config.js";
import type { Dispatcher } from "../../structures/Dispatcher.js";
import { expireMessage } from "../../utils/Messages.js";
import { Util } from "../../utils/Util.js";

@ApplyOptions<Listener.Options>({
    event: "voiceStateUpdate"
})
export class VoiceStateUpdateEvent extends Listener {
    public override async run(oldState: VoiceState, newState: VoiceState): Promise<any> {
        const dispatcher = this.container.client.shoukaku.queue.get(newState.guild.id);
        if (!dispatcher) return undefined;

        const newVC = newState.channel;
        const oldVC = oldState.channel;
        const oldID = oldVC?.id;
        const newID = newVC?.id;
        const queueVCId = dispatcher.voiceChannel.id;
        const queueVC = newState.guild.channels.cache.get(queueVCId) as VoiceChannel | undefined;
        const oldMember = oldState.member;
        const member = newState.member;
        const queueVCMembers = queueVC?.members.filter(m => !m.user.bot);
        const newVCMembers = newVC?.members.filter(m => !m.user.bot);
        const botID = this.container.client.user!.id; // TODO: Handle bot moved & kicked from voice channel in VoiceConnection directly?

        // Handle when bot gets kicked from the voice channel
        if (queueVCId && oldMember?.id === botID && oldID === queueVCId && newID === undefined) {
            try {
                await dispatcher.player?.setPaused(true);
                clearTimeout(dispatcher.timeout!);
                this.container.client.logger.info(`Disconnected from the voice channel at ${newState.guild.name}, the queue was deleted.`);
                const msg = await dispatcher.announce(
                    Util.createEmbed("warn", "Someone disconnected me from the voice channel, so I cleared the queue. How rude! Use `play` to call me back.").setTitle(
                        "🍃 Blown away"
                    )
                );
                if (msg && dispatcher.embedPlayer?.textChannel) expireMessage(msg);
                dispatcher.destroy();
            } catch (error) {
                this.container.client.logger.error(error);
            }
        }

        if (newState.mute !== oldState.mute || newState.deaf !== oldState.deaf) return undefined; // TODO: Handle all listeners deaf & bot muted event?

        // Handle when the bot is moved to another voice channel
        if (queueVCId && member?.id === botID && oldID === queueVCId && newID !== queueVCId && newID !== undefined) {
            if (!newVCMembers) return undefined;
            if (newVCMembers.size === 0 && dispatcher.timeout === null) await this.doTimeout(newVCMembers, dispatcher);
            else if (newVCMembers.size > 0 && dispatcher.timeout !== null) await this.resumeTimeout(newVCMembers, dispatcher);
        }

        // Handle when user leaves voice channel
        if (queueVCId && queueVCMembers && oldID === queueVCId && newID !== queueVCId && !member?.user.bot && dispatcher.timeout === null && deleteQueueTimeout !== 0) {
            await this.doTimeout(queueVCMembers, dispatcher);
        }

        // Handle when user joins voice channel or bot gets moved
        if (newID === queueVCId && !member?.user.bot && deleteQueueTimeout !== 0 && queueVCMembers) await this.resumeTimeout(queueVCMembers, dispatcher);

        return null;
    }

    private async doTimeout(vcMembers: Collection<Snowflake, GuildMember>, dispatcher: Dispatcher): Promise<any> {
        try {
            if (vcMembers.size > 0) return undefined;
            clearTimeout(dispatcher.timeout!);
            dispatcher.timeout = null;
            void dispatcher.embedPlayer?.update();
            await dispatcher.player?.setPaused(true);
            const duration = Util.formatMS(deleteQueueTimeout);
            dispatcher.oldVoiceStateUpdateMessage = null;
            dispatcher.timeout = setTimeout(async () => {
                const inRequester = Boolean(dispatcher.embedPlayer?.textChannel);
                dispatcher.destroy();
                const notice = await dispatcher.announce(
                    Util.createEmbed("warn", `Nobody came back within **${duration}**, so I left and cleared the queue. Use \`play\` when you want another song!`).setTitle(
                        "⏹ Queue cleared"
                    )
                );
                if (notice && inRequester) expireMessage(notice);
            }, deleteQueueTimeout);
            const msg = await dispatcher.announce(
                Util.createEmbed(
                    "warn",
                    `Everyone left, and a bard without an audience is just talking to the wind. Come back within **${duration}**, or I'll clear the queue.`
                ).setTitle("⏸ Music paused")
            );
            if (msg) dispatcher.oldVoiceStateUpdateMessage = msg.id;
        } catch (error) {
            this.container.client.logger.error(error);
        }

        return null;
    }

    private async resumeTimeout(vcMembers: Collection<Snowflake, GuildMember>, dispatcher: Dispatcher): Promise<any> {
        if (vcMembers.size > 0) {
            if (!dispatcher.player?.paused) return undefined;
            try {
                clearTimeout(dispatcher.timeout!);
                dispatcher.timeout = null;
                dispatcher.oldVoiceStateUpdateMessage = null;
                void dispatcher.embedPlayer?.update();
                await dispatcher.player.setPaused(false);
            } catch (error) {
                this.container.client.logger.error(error);
            }
        }

        return null;
    }
}
