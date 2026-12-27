"use client";

import { ReactNode } from "react";
import { Libre_Baskerville } from "next/font/google";
import { ScrollProvider } from "./ScrollContext";
import BrandMark from "./BrandMark";
import LeftRail from "./LeftRail";
import SearchBar from "./SearchBar";
import StatusBar from "./StatusBar";
import ChatBot from "./ChatBot";
import MusicPrompt from "./MusicPrompt";

// Set here rather than in the root layout so the admin keeps its own fonts.
const baskerville = Libre_Baskerville({
  subsets: ["latin"],
  weight: ["400", "700"],
  style: ["normal", "italic"],
  variable: "--font-baskerville",
  display: "swap",
});

type Props = {
  children: ReactNode;
  status: string;
  calUrl: string;
  email: string;
  hasThoughts?: boolean;
  showLeftRail?: boolean;
};

export default function Shell({ children, status, calUrl, email, hasThoughts = true, showLeftRail = true }: Props) {
  return (
    <ScrollProvider>
      <div className={`site ${baskerville.variable}`}>
        <BrandMark forceVisible={!showLeftRail} />
        {showLeftRail ? <LeftRail hasThoughts={hasThoughts} /> : null}
        <SearchBar hasThoughts={hasThoughts} />
        {children}
        <StatusBar status={status} calUrl={calUrl} email={email} />
        <ChatBot calUrl={calUrl} />
        <MusicPrompt />
      </div>
    </ScrollProvider>
  );
}
