import type { Metadata } from "next";
import { Inter, Space_Grotesk, Geist_Mono } from "next/font/google";
import { Providers } from "@/components/Providers";
import { THEME_INIT_SCRIPT } from "@/components/theme/theme-script";
import { SIDEBAR_INIT_SCRIPT } from "@/components/layout/sidebar-state";
import { cn } from "@/lib/utils";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
const heading = Space_Grotesk({ subsets: ["latin"], variable: "--font-display" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });

export const metadata: Metadata = {
  title: { default: "RemoteScan Operations", template: "%s · RemoteScan" },
  description: "Remote scanning operations management for imaging facilities",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // Theme + sidebar attributes are corrected by the inline script before
    // paint, so React must accept the DOM's values on hydration.
    <html lang="en" suppressHydrationWarning className={cn("h-full antialiased", inter.variable, heading.variable, geistMono.variable)}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `${THEME_INIT_SCRIPT};${SIDEBAR_INIT_SCRIPT}` }} />
      </head>
      <body className="min-h-full font-sans">
        <div className="app-backdrop" aria-hidden />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
