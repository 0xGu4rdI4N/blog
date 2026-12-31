import { EB_Garamond, JetBrains_Mono } from "next/font/google";
import "./globals.css";
// Import CSS for Math and Code Highlighting
import "katex/dist/katex.min.css";
// You can download a prism theme css and import it, or use a CDN link in head
// For production, it's best to import a CSS file.

const garamond = EB_Garamond({
  subsets: ["latin"],
  style: ['normal', 'italic'],
  variable: "--font-serif"
});
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata = {
  title: "Raunak",
  description: "Exploring the intersection of Biology and ML.",
};

import Navbar from "../components/Navbar";

// ... imports ...

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${garamond.variable} ${jetbrains.variable}`}>
      <head>
        {/* One Dark theme for Prism Code Blocks */}
        <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/prism/1.29.0/themes/prism-tomorrow.min.css" />
      </head>
      <body className="transition-colors duration-300 antialiased">
        <div className="sheet">
          <Navbar />
          <main>
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}