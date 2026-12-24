export interface Artwork {
  poster: string;
  frame?: number;
  foil?: { left: number; top: number; width: number };
  logo: string;
  brighten?: number;
  disc?: string;
  spine: { url: string; left?: number; width?: number };
  shots: [string, string, string, string];
}

const playstation = "https://image.api.playstation.com/vulcan";
const gmedia = "https://gmedia.playstation.com/is/image/SIEPDC";
const microsoft = "https://store-images.s-microsoft.com/image";
const steam =
  "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps";

const launchbox = "https://images.launchbox-app.com";
const launchboxNew = "https://gamesdb-images.launchbox-app.com";
const leonidaverse = "https://assets.leonidaverse.com/tools/ps5-cover";

export const sources = {
  "gta-vi": {
    poster: `${playstation}/ap/rnd/202606/1818/2ebe6fa868c682fcd3d7c5bc866bc95697c02aa4c8f16dc2.jpg`,
    frame: 48,
    logo: "https://cdn2.steamgriddb.com/logo/fd8cf493db5a9c2e3c03e76d722518f7.png",
    spine: {
      url: `${leonidaverse}/gta-6-ps5-cover-template-v2.jpg`,
      left: 5104,
      width: 528,
    },
    shots: [
      `${gmedia}/grand-theft-auto-vi-screenshot-02-en-06may25?wid=1600`,
      `${gmedia}/grand-theft-auto-vi-screenshot-03-en-06may25?wid=1600`,
      `${gmedia}/grand-theft-auto-vi-screenshot-04-en-06may25?wid=1600`,
      `${gmedia}/grand-theft-auto-vi-screenshot-01-en-06may25?wid=1600`,
    ],
  },
  "the-witcher-3": {
    poster: `${microsoft}/apps.13986.69531514236615003.534d4f71-03cb-4592-929a-b00a7de28b58.c4152bcf-9088-4e35-98b5-9a2e44b927c5`,
    foil: { left: 238, top: 934, width: 1008 },
    logo: `${steam}/292030/logo_2x.png`,
    brighten: 4,
    disc: `${launchboxNew}/r2_68673179-2bef-4e92-8e38-6041046427ed.png`,
    spine: { url: `${launchbox}/d801cad9-741f-4b40-8585-b08d2ab5122a.jpg` },
    shots: [
      `${steam}/292030/f7f564ecedd09b3e503b071a637aeefdedbeedd8/ss_f7f564ecedd09b3e503b071a637aeefdedbeedd8.1920x1080.jpg`,
      `${steam}/292030/0a38e4d0d57f15934772dbe09b322d08132d5518/ss_0a38e4d0d57f15934772dbe09b322d08132d5518.1920x1080.jpg`,
      `${steam}/292030/19c03c2b997d3a393fc629fd42f55ddb4a3d8dd0/ss_19c03c2b997d3a393fc629fd42f55ddb4a3d8dd0.1920x1080.jpg`,
      `${steam}/292030/3a3f430982cc3bccac1633d3ea60a30bf3d1ae9e/ss_3a3f430982cc3bccac1633d3ea60a30bf3d1ae9e.1920x1080.jpg`,
    ],
  },
  "cyberpunk-2077": {
    poster: `${microsoft}/apps.47379.63407868131364914.bcaa868c-407e-42c2-baeb-48a3c9f29b54.89bb995b-b066-4a53-9fe4-0260ce07e894`,
    foil: { left: 154, top: 1000, width: 1132 },
    logo: `${steam}/1091500/logo_2x.png`,
    disc: `${launchbox}/bf615b94-eae8-4eed-a3b4-f931c7cccd7c.png`,
    spine: { url: `${launchbox}/0d46030d-6fea-41e3-b138-a74c3571d6a4.jpg` },
    shots: [
      `${steam}/1091500/f678ed77c2fe7060ac9c64e32e1472e3ec3ab7dc/ss_f678ed77c2fe7060ac9c64e32e1472e3ec3ab7dc.1920x1080.jpg`,
      `${steam}/1091500/ss_2f649b68d579bf87011487d29bc4ccbfdd97d34f.1920x1080.jpg`,
      `${steam}/1091500/900f9bda156599fcd235f08ffb64667f9baa1afe/ss_900f9bda156599fcd235f08ffb64667f9baa1afe.1920x1080.jpg`,
      `${steam}/1091500/0ed9487e305983d60646ba163a3d8970efb6b347/ss_0ed9487e305983d60646ba163a3d8970efb6b347.1920x1080.jpg`,
    ],
  },
  "god-of-war": {
    poster: `${playstation}/img/rnd/202010/2217/Z7hV9hpxaxrPeZJp5b3iThJp.png`,
    foil: { left: 110, top: 238, width: 1228 },
    logo: `${playstation}/img/rnd/202010/2217/zMLHwjyNqTFvYHZHEOUIJFUK.png`,
    disc: `${launchboxNew}/r2_a4e0f015-de3e-463e-bd5b-dd9aced19056.png`,
    spine: {
      url: `${launchboxNew}/r2_70796fde-b96f-45f3-8254-d28db5e5787e.png`,
    },
    shots: [
      `${steam}/1593500/ss_f1bff24d3967a21d303d95e11ed892e3d9113057.1920x1080.jpg`,
      `${steam}/1593500/ss_3670ba72c7e3e9c3c3225547ef2c1053504e62b8.1920x1080.jpg`,
      `${steam}/1593500/ss_93a3ca63aa2cd8c675bbb6430324ee3f2d44b845.1920x1080.jpg`,
      `${steam}/1593500/ss_6eccc970b5de2943546d93d319be1b5c0618f21b.1920x1080.jpg`,
    ],
  },
  minecraft: {
    poster: `${microsoft}/apps.808.14492077886571533.be42f4bd-887b-4430-8ed0-622341b4d2b0.c8274c53-105e-478b-9f4b-41b8088210a3`,
    logo: "https://upload.wikimedia.org/wikipedia/commons/1/14/Minecraft_Logo.png",
    disc: `${launchboxNew}/r2_f53bac8e-1daf-481c-aa6b-188dcc101ad6.png`,
    spine: {
      url: `${launchboxNew}/r2_6586089e-181a-400c-a966-d6ceeaf41280.jpg`,
    },
    shots: [
      `${microsoft}/apps.47244.14492077886571533.be42f4bd-887b-4430-8ed0-622341b4d2b0.1307c24a-a2fb-4cb4-9fb8-d1e81ebf75d0`,
      `${microsoft}/apps.26021.14492077886571533.be42f4bd-887b-4430-8ed0-622341b4d2b0.5c128930-e363-462f-8e67-ae3ca9b520d5`,
      `${microsoft}/apps.63804.14492077886571533.28b7d282-6a14-44b0-bed0-cecfc2543cea.38a3002f-7d5e-447b-887d-d25be07416d9`,
      `${microsoft}/apps.53164.14492077886571533.be42f4bd-887b-4430-8ed0-622341b4d2b0.28ba713d-913d-4097-a3a7-a3d065f2bccf`,
    ],
  },
} satisfies Record<string, Artwork>;

export type GameId = keyof typeof sources;
