import { Toaster } from "@/components/ui/sonner";
import { ReduxProvider } from "@/redux/Provider";
import { Outfit } from "next/font/google";
import "./globals.css";

const fontPrimary = Outfit({ subsets: ["latin"], variable: "--font-sans" });

export const metadata = {
  title: "TMS SaaS Software | Goods Transport & Fleet Management",
  description:
    "Multi-tenant SaaS Transport Management System for FTL/PTL transporters, fleet operators, booking, bilty, dispatch, and billing.",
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
