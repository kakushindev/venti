import process from "node:process";
import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import { SapphireClient } from "@sapphire/framework";
import * as constants from "../constants/index.js";
import { Favorites } from "../database/Favorites.js";
import { GuildSetting } from "../database/GuildSetting.js";
import type { Contract } from "../prisma/contract.d.js";
import contractJson from "../prisma/contract.json" with { type: "json" };
import { Util } from "../utils/Util.js";
import { ShoukakuHandler } from "./ShoukakuHandler.js";

export class Venti extends SapphireClient {
    public readonly shoukaku = new ShoukakuHandler(this);
    public readonly util = new Util();
    public readonly constants = constants;
    public readonly prisma = postgres({
        contract: contractFromJson<Contract>(contractJson),
        url: process.env.DATABASE_URL,
        poolOptions: { connectionTimeoutMillis: 5_000 }
    });

    public readonly databases = {
        guild: new GuildSetting(this),
        favorites: new Favorites(this)
    };
}

declare module "@sapphire/framework" {
    interface Preconditions {
        ownerOnly: never;
        memberInVoice: never;
        memberVoiceJoinable: never;
        memberInSameVoice: never;
        isNodeAvailable: never;
        isInsideRequester: never;
        isPlayerPlaying: never;
    }
}

declare module "discord.js" {
    interface Client {
        shoukaku: ShoukakuHandler;
        prisma: Venti["prisma"];
        util: Util;
        databases: Venti["databases"];
    }
}
