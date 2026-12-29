import type { UserError } from "@sapphire/framework";
import { Identifiers } from "@sapphire/framework";
import type { EmbedBuilder, PermissionsString } from "discord.js";
import { Util } from "./Util.js";

/** Explains why a command did not run, or returns null when the precondition asked to stay silent. */
export function createDeniedEmbed({ context, message, identifier }: UserError): EmbedBuilder | null {
    const details = new Object(context) as { silent?: boolean; remaining?: number; missing?: PermissionsString[] };
    if (details.silent) return null;

    if (identifier === (Identifiers.PreconditionCooldown as string) && details.remaining) {
        return Util.createEmbed("error", `Easy there, even a bard needs to catch his breath! Try again in **${(details.remaining / 1_000).toFixed(1)}** seconds.`, true);
    }

    const isClient = identifier === (Identifiers.PreconditionClientPermissions as string);
    if (details.missing && (isClient || identifier === (Identifiers.PreconditionUserPermissions as string))) {
        const permissions = details.missing.map(x => `- ${Util.readablePermission(x)}`).join("\n");
        return Util.createEmbed("error", `${isClient ? "I need" : "You need"} these permissions for this command:\n${permissions}`, true);
    }

    return Util.createEmbed("error", message, true);
}
