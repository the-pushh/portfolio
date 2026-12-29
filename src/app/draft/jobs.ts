export type Sheet = { title: string; text: string };
export type Job = {
  slug: string;
  company: string;
  role: string;
  when: string;
  /** Months since January 2022, for the time bar. */
  from: number;
  to: number;
  color: string;
  headline: string;
  text: string;
  number: string;
  numberLabel: string;
  sheets: Sheet[];
  aside: string;
};

// Draft copy, newest first. The dates are the live site's and still need checking against the resume.
export const jobs: Job[] = [
  {
    slug: "omegalabs",
    company: "OMEGALabs",
    role: "Founding Engineer",
    when: "Oct 2024 to Oct 2026",
    from: 33,
    to: 58,
    color: "#7f9cf5",
    headline: "First it watched the work. Then it helped.",
    text: "Two stints on one idea. The first built the screen recording pipeline. The second turned that context into Ω Focus, which reads the screen on the device and suggests what to do next.",
    number: "350+",
    numberLabel: "commits shipped to TestFlight",
    sheets: [
      { title: "The first stint", text: "Capture what people do on their screens." },
      { title: "The second stint", text: "Use that context to tell them what to do next." },
    ],
    aside: "He left, then came back to finish the thought.",
  },
  {
    slug: "foliox",
    company: "folioX",
    role: "Founding Engineer",
    when: "Dec 2023 to Sept 2024",
    from: 23,
    to: 33,
    color: "#f3bc54",
    headline: "Many wallets, one name.",
    text: "Tagzz turned a handful of wallet addresses into a single identity people could read. Backend, SDKs, design system and the site that sold it.",
    number: "?",
    numberLabel: "number to find",
    sheets: [{ title: "Tagzz", text: "Several wallets in, one readable identity out." }],
    aside: "Ask him about this one. He hasn't told me the good part yet.",
  },
  {
    slug: "ngram",
    company: "ngram",
    role: "SDE Intern",
    when: "Jan to Aug 2023",
    from: 12,
    to: 20,
    color: "#a6b99f",
    headline: "Getting structure out of a messy web.",
    text: "Language models that pulled usable insights from scraped pages, plus the rate limits, scheduled jobs and sitemaps that kept it all standing.",
    number: "?",
    numberLabel: "number to find",
    sheets: [{ title: "In and out", text: "Scraped pages in, structured insight out." }],
    aside: "He was feeding web pages to language models back in 2023.",
  },
  {
    slug: "nuance",
    company: "Nuance",
    role: "SDE Intern",
    when: "May to Jul 2022",
    from: 4,
    to: 7,
    color: "#ceaccb",
    headline: "Doctors talk. The report writes itself.",
    text: "Interface and API work on a voice-based clinical documentation product, with tests written first.",
    number: "?",
    numberLabel: "number to find",
    sheets: [{ title: "Speech to report", text: "A voice product, years before CallMe." }],
    aside: "Voice, already. He keeps coming back to it.",
  },
  {
    slug: "onboardstudio",
    company: "OnboardStudio",
    role: "Co-founder and developer",
    when: "Mar to Oct 2022",
    from: 2,
    to: 10,
    color: "#ef8a6a",
    headline: "Somewhere for a DAO to keep what it knows.",
    text: "A knowledge platform for teams with no office and no boss. Built end to end, from the interface to the servers.",
    number: "$20,000",
    numberLabel: "raised in grants",
    sheets: [{ title: "The first one", text: "Co-founded, built and shipped while still at college." }],
    aside: "He was still in college. Two jobs that summer.",
  },
];
