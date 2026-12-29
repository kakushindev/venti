import { Rest } from "shoukaku";

/** @see https://github.com/topi314/LavaLyrics#lyrics-object */
export interface Lyrics {
    sourceName: string;
    provider: string;
    text: string | null;
    lines: { timestamp: number; line: string }[];
}

const REFRESH_COOLDOWN = 30_000;

export class VentiRest extends Rest {
    private visitorIdRefresh: { at: number; result: Promise<boolean> } | null = null;

    /**
     * Makes Lavalink use a new YouTube visitor ID, and resolves to whether that worked.
     * YouTube sometimes refuses the current one, then every song fails with status 403 until it is renewed.
     * All players share the ID, so calls close to each other share one refresh.
     * @see https://github.com/lavalink-devs/youtube-source/issues/261
     */
    public async refreshVisitorId(): Promise<boolean> {
        if (!this.visitorIdRefresh || Date.now() - this.visitorIdRefresh.at > REFRESH_COOLDOWN) {
            const { url, auth } = this as unknown as { url: string; auth: string };
            const result = fetch(new URL("/youtube/visitor-data", url), {
                method: "POST",
                headers: { Authorization: auth },
                signal: AbortSignal.timeout(10_000)
            }).then(
                response => response.ok,
                () => false
            );
            this.visitorIdRefresh = { at: Date.now(), result };
        }
        return this.visitorIdRefresh.result;
    }

    /** Needs the LavaLyrics plugin, without it the server responds with 404. Resolves to undefined when there are no lyrics. */
    public async getLyrics(track: string): Promise<Lyrics | undefined> {
        return this.fetch<Lyrics>({ endpoint: "/lyrics", options: { params: { track, skipTrackSource: "false" } } });
    }
}
