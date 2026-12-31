import type { Metadata } from "next";
import "../styles.css";
import { AppProviders } from "./providers";
import { DM_Sans, Pinyon_Script, Playfair_Display } from "next/font/google";
import { GoogleTagManager } from "@next/third-parties/google";

const dmSans = DM_Sans({ subsets: ["latin"], axes: ["opsz"], display: "swap", variable: "--font-dm-sans" });
const pinyonScript = Pinyon_Script({ subsets: ["latin"], weight: "400", display: "swap", variable: "--font-pinyon-script" });
const playfairDisplay = Playfair_Display({ subsets: ["latin"], weight: "400", display: "auto", style: "italic", variable: "--font-playfair-display" });



export const metadata: Metadata = {
  title: { default: "Najm Estate — Premium Property in Saudi Arabia", template: "%s | Najm Estate" },
  description: "Najm Estate curates premium villas, residences and investment properties across Saudi Arabia.",
  openGraph: { title: "Najm Estate — Premium Property in Saudi Arabia", description: "Premium villas, residences and investment properties across Saudi Arabia.", type: "website" },
  twitter: { card: "summary_large_image" },
  icons: { icon: { url: "/images/thumbnail.png", type: "image/png" }, apple: "/images/thumbnail.png" },
};

// export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
//   return (
//     // <html lang="en" suppressHydrationWarning>
//     <html lang="en" className={dmSans.variable} suppressHydrationWarning>
//       <body><AppProviders>{children}</AppProviders></body>
//     </html>
//   );
// }

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={dmSans.variable} suppressHydrationWarning>
      <GoogleTagManager gtmId="GTM-W82CXF9F" />
      <body>
        <noscript>
          <iframe
            src="https://www.googletagmanager.com/ns.html?id=GTM-W82CXF9F"
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
          />
        </noscript>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
