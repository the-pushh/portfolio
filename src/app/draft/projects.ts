// Placeholder copy, newest first. The pictures are in public/draft/prints.webp, 3 to a row, in this order.
export type Project = { slug: string; name: string; when: string; text: string; live?: string; code: string; aside: string };

export const projects: Project[] = [
  {
    slug: "traffic", name: "Traffic", when: "Nov 2026",
    text: "A small city you can rearrange. Move a road or change a signal, and watch every driver deal with it.",
    live: "https://traffic-sim-one.vercel.app", code: "https://github.com/the-pushh/traffic-sim",
    aside: "Try taking out one road. I've seen him do it for an hour.",
  },
  {
    slug: "handyman", name: "Handyman", when: "Nov 2026",
    text: "Point your phone at the broken thing. It looks, asks, listens, and shows you which part to touch.",
    live: "https://handyman.thepushh.com", code: "https://github.com/the-pushh/handy-man",
    aside: "A hackathon. He came home smelling of solder and pizza.",
  },
  {
    slug: "hum", name: "Hum", when: "Oct 2026",
    text: "Hum a tune before you forget it. It comes back as notes you can move, play and finish in your studio.",
    live: "https://hum.thepushh.com", code: "https://github.com/the-pushh/hum-2-music",
    aside: "He tests this one at night. I have opinions.",
  },
  {
    slug: "call-me", name: "Call Me", when: "Jun 2026",
    text: "An AI that phones you first. Every model in it was picked by timing how long you'd wait for an answer.",
    live: "https://callme.thepushh.com", code: "https://github.com/the-pushh/call-me",
    aside: "Pick up. It's friendlier than most people who call.",
  },
  {
    slug: "life-offline", name: "LifeOffline", when: "Jun 2026",
    text: "Years of saved reels, brought home and written down, so they can be searched. Nothing leaves the laptop.",
    code: "https://github.com/the-pushh/life-offline",
    aside: "Mostly vinyl shops, if you were wondering.",
  },
  {
    slug: "liquid-staking", name: "Liquid Staking", when: "Nov 2023",
    text: "Two places to stake ETH, one form to do it from.",
    live: "https://lst-agg.vercel.app/", code: "https://github.com/the-pushh/Liquid-Staking-Agg",
    aside: "I don't stake. I nap.",
  },
  {
    slug: "panda-wallet", name: "Panda Wallet", when: "Dec 2022",
    text: "A crypto wallet with no secret phrase to lose. If you're locked out, friends you picked let you back in.",
    code: "https://github.com/dark-circles-2022/wallet",
    aside: "No pandas were consulted.",
  },
  {
    slug: "shatranj", name: "Shatranj", when: "Nov 2021",
    text: "Chess for keeps. Win, and you take home a piece nobody else has.",
    code: "https://github.com/GHODA-crypto/shatranj",
    aside: "I knock the pieces over. It's a valid opening.",
  },
  {
    slug: "marsmello", name: "Marsmello", when: "Aug 2021",
    text: "Settle Mars one tile at a time: dig, build, trade. The first big one, made with friends.",
    live: "https://marsmello.netlify.app/", code: "https://github.com/jayeshbhole/MarsMello",
    aside: "Look at those pixels. It started here.",
  },
];
