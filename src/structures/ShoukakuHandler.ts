import { URL } from "node:url";
import { Collection } from "discord.js";
import type { LavalinkResponse, Node } from "shoukaku";
import { Connectors, Shoukaku } from "shoukaku";
import { lavalink, lavalinkRest } from "../config.js";
import type { DispatcherOptions } from "../typings/index.js";
import { Util } from "../utils/Util.js";
import { Dispatcher } from "./Dispatcher.js";
import type { Venti } from "./Venti.js";

export class ShoukakuHandler extends Shoukaku {
    public readonly queue = new Collection<string, Dispatcher>();

    public constructor(public readonly client: Venti) {
        super(new Connectors.DiscordJS(client), lavalink.servers, lavalink.options);
    }

    public getDispatcher(options: DispatcherOptions): Dispatcher {
        return this.queue.ensure(options.guild.id, () => new Dispatcher(this.client, options));
    }

    /** Resolves a link, or searches YouTube for anything else. */
    public static async restResolve(node: Node, query: string): Promise<LavalinkResponse | { error: string }> {
        const identifier = Util.isValidURL(query) ? query : `ytsearch:${query}`;
        try {
            if (!lavalinkRest.host) return (await node.rest.resolve(identifier)) ?? { error: "Lavalink sent an empty response" };

            const url = new URL("/v4/loadtracks", lavalinkRest.host);
            url.searchParams.set("identifier", identifier);
            const response = await fetch(url, {
                headers: { Authorization: lavalinkRest.auth ?? (node.rest as unknown as { auth: string }).auth },
                signal: AbortSignal.timeout(lavalink.options.restTimeout * 1_000)
            });
            if (!response.ok) return { error: `Lavalink responded with status ${response.status}` };
            return (await response.json()) as LavalinkResponse;
        } catch (error) {
            return { error: (error as Error).message };
        }
    }
}
