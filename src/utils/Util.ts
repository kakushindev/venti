import { URL } from "url";
import { Colors, EmbedBuilder, escapeMarkdown } from "discord.js";
import prettyMilliseconds from "pretty-ms";
import { embedInfoColor, Emojis } from "../constants/index.js";

type hexColorsType = "error" | "info" | "success" | "warn";
const hexColors: Record<hexColorsType, number> = {
    error: Colors.Red,
    info: Number.parseInt(embedInfoColor.replace("#", ""), 16),
    success: Colors.Green,
    warn: Colors.Yellow
};

// oxlint-disable-next-line typescript/no-extraneous-class -- existing namespace for helpers
export class Util {
    public static readonly commandErrorMessage = "Oh no, that hit a sour note! Something went wrong on my side, please try again.";

    public static durationToMS(dur: string): number {
        return (
            dur
                .split(":")
                .map(Number)
                .reduce((acc, curr) => curr + acc * 60) * 1_000
        );
    }

    public static formatDate(dateFormat: Intl.DateTimeFormat, date: Date | number = new Date()): string {
        const data = dateFormat.formatToParts(date);
        return "<year>-<month>-<day>"
            .replaceAll("<year>", data.find(dateVal => dateVal.type === "year")!.value)
            .replaceAll("<month>", data.find(dateVal => dateVal.type === "month")!.value)
            .replaceAll("<day>", data.find(dateVal => dateVal.type === "day")!.value);
    }

    public static formatMS(ms: number): string {
        if (Number.isNaN(ms)) throw new Error("value is not a number.");
        return prettyMilliseconds(ms, {
            verbose: true,
            compact: false,
            secondsDecimalDigits: 0
        });
    }

    /** Joins as many lines as fit, and tells how many are left out. */
    public static fitLines(lines: string[], limit: number): string {
        let length = 0;
        const count = lines.findIndex(x => (length += x.length + 1) > limit);
        if (count === -1) return lines.join("\n");
        return `${lines.slice(0, count).join("\n")}\n-# And **${lines.length - count}** more...`;
    }

    public static getColor(type: hexColorsType): number {
        return hexColors[type];
    }

    public static createEmbed(type: hexColorsType, message?: string, emoji = false): EmbedBuilder {
        const embed = new EmbedBuilder().setColor(hexColors[type]);

        if (message) embed.setDescription(message);
        if (type === "error" && emoji) embed.setDescription(`${Emojis.NO} **|** ${message!}`);
        if (type === "success" && emoji) embed.setDescription(`${Emojis.YES} **|** ${message!}`);
        return embed;
    }

    /** Escapes a value for an embed field, which can be neither empty nor longer than 1024 characters. */
    public static fieldValue(value: string): string {
        return escapeMarkdown(value.slice(0, 256)) || "Unknown";
    }

    /** Turns a permission name into the way Discord shows it, "EmbedLinks" becomes "Embed Links". */
    public static readablePermission(permission: string): string {
        return permission.replaceAll(/(?<=[a-z])(?=[A-Z])/gu, " ");
    }

    public static readableTime(duration: number): string {
        const SECOND = 1_000;
        const MINUTE = SECOND * 60;
        const HOUR = MINUTE * 60;
        const seconds = Math.floor(duration / SECOND) % 60;
        if (duration < MINUTE) return `00:${seconds.toString().padStart(2, "0")}`;
        const minutes = Math.floor(duration / MINUTE) % 60;
        let output = `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
        if (duration >= HOUR) {
            const hours = Math.floor(duration / HOUR);
            output = `${hours.toString().padStart(2, "0")}:${output}`;
        }
        return output;
    }

    public static isValidURL(url: string): boolean {
        try {
            new URL(url);
            return true;
        } catch {
            return false;
        }
    }
}
