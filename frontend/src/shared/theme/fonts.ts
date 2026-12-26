import { Archivo, Caveat_Brush, JetBrains_Mono } from "next/font/google";

const grotesk = Archivo({
  variable: "--font-face-grotesk",
  subsets: ["latin"],
});

const hand = Caveat_Brush({
  variable: "--font-face-hand",
  subsets: ["latin"],
  weight: "400",
});

const mono = JetBrains_Mono({
  variable: "--font-face-mono",
  subsets: ["latin"],
});

export const fontVariables = [grotesk.variable, hand.variable, mono.variable].join(" ");
