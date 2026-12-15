import { Toaster } from "@/components/ui/sonner";
import { ReduxProvider } from "@/redux/Provider";
import { Outfit } from "next/font/google";
import "./globals.css";

const fontPrimary = Outfit({ subsets: ["latin"], variable: "--font-sans" });

export const metadata = {
  title: "TMS Cloud | Goods Transport & Fleet Operating System",
  description:
    "Multi-tenant SaaS Transport Management System for FTL/PTL transporters, fleet operators, booking, bilty, dispatch, and billing.",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    shortcut: ["/favicon.ico"],
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="bg-background" suppressHydrationWarning>
      <body
        className={`${fontPrimary.variable} font-sans antialiased overflow-x-hidden`}
        suppressHydrationWarning
      >
        <ReduxProvider>
          {children}
          <Toaster position="top-right" richColors />
        </ReduxProvider>
      </body>
    </html>
  );
}
