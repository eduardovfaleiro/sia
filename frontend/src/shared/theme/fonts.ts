import { Archivo, JetBrains_Mono } from "next/font/google";

const grotesk = Archivo({
  variable: "--font-face-grotesk",
  subsets: ["latin"],
});

const mono = JetBrains_Mono({
  variable: "--font-face-mono",
  subsets: ["latin"],
});

export const fontVariables = [grotesk.variable, mono.variable].join(" ");
