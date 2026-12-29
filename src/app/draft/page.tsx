import type { Metadata } from "next";
import { Libre_Baskerville } from "next/font/google";
import Hero from "./Hero";
import Folders from "./Folders";
import Projects from "./Projects";
import Confidant from "./Confidant";
import "./draft.css";

export const metadata: Metadata = { title: "ThePushh, v3 draft", icons: { icon: "/draft/icon.svg", apple: "/draft/apple-touch-icon.png" }, robots: { index: false, follow: false } };

const baskerville = Libre_Baskerville({
  subsets: ["latin"],
  weight: ["400", "700"],
  style: ["normal", "italic"],
  variable: "--font-baskerville",
  display: "swap",
});

export default function DraftPage() {
  return (
    <main className={`v3 ${baskerville.variable}`} suppressHydrationWarning>
      <script dangerouslySetInnerHTML={{ __html: `try{if(localStorage.getItem("look")==="liquid")document.currentScript.parentElement.dataset.look="liquid"}catch{}` }} />
      <Hero />
      <Folders />
      <Projects />
      <section className="v3-next">
        <p>The door to the listening room goes here.</p>
      </section>
      <Confidant />
    </main>
  );
}
