import { URL } from "node:url";
import { Collection } from "discord.js";
import type { LavalinkResponse, Node, ShoukakuOptions } from "shoukaku";
import { Connectors, Shoukaku } from "shoukaku";
import { lavalink, lavalinkRest } from "../config.js";
import type { DispatcherOptions } from "../typings/index.js";
import { Util } from "../utils/Util.js";
import { Dispatcher } from "./Dispatcher.js";
import type { Venti } from "./Venti.js";
import { VentiRest } from "./VentiRest.js";

type Structures = NonNullable<ShoukakuOptions["structures"]>;

export const searchSources = {
    youtube: { name: "YouTube", prefix: "ytsearch" },
    youtubemusic: { name: "YouTube Music", prefix: "ytmsearch" },
    spotify: { name: "Spotify", prefix: "spsearch" },
    applemusic: { name: "Apple Music", prefix: "amsearch" }
};

export type SearchSource = keyof typeof searchSources;

const linkSources: Record<string, SearchSource | undefined> = {
    "open.spotify.com": "spotify",
    "spotify.link": "spotify",
    "music.apple.com": "applemusic"
};

export function isSearchSource(name: string): name is SearchSource {
    return Object.hasOwn(searchSources, name);
}

export class ShoukakuHandler extends Shoukaku {
    public readonly queue = new Collection<string, Dispatcher>();

    public constructor(public readonly client: Venti) {
        super(new Connectors.DiscordJS(client), lavalink.servers, { ...lavalink.options, structures: { rest: VentiRest as unknown as Structures["rest"] } });
    }

    public getDispatcher(options: DispatcherOptions): Dispatcher {
        return this.queue.ensure(options.guild.id, () => new Dispatcher(this.client, options));
    }

    /** Resolves a link, or searches for anything else. */
    public static async restResolve(node: Node, query: string, source: SearchSource = "youtube"): Promise<LavalinkResponse | { error: string }> {
        const identifier = Util.isValidURL(query) ? query : `${searchSources[source].prefix}:${query}`;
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

    /** Names the streaming service a failed request needs, when the music server does not support it. */
    public static async findMissingSource(node: Node, query: string, source: SearchSource): Promise<string | null> {
        const needed = Util.isValidURL(query) ? linkSources[new URL(query).hostname] : source;
        if (needed !== "spotify" && needed !== "applemusic") return null;
        const info = await node.rest.getLavalinkInfo().catch(() => undefined);
        return info && !info.sourceManagers.includes(needed) ? searchSources[needed].name : null;
    }
}
