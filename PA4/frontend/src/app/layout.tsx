import React from "react";
import { Inter } from "next/font/google";
import { Sidebar, TopBar } from "@/components/Navbar";
import type { Metadata, Viewport } from "next";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "RoadWatch",
  description: "Pothole detector and mapper",
  icons: "/img/logo.svg", //having an icon.png or icon.svg in app folder works too
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) /* LayoutRoutes<"/"> */ {
  return (
    // suppressHydrationWarning: needed by next-themes, which sets the `dark` class before hydration.
    <html lang="en" data-lt-installed="true" suppressHydrationWarning>
      <body className={`${inter.className} antialiased`}>
        {/* TODO(theme): wrap in <ThemeProvider attribute="class"> from next-themes */}
        <div className="min-h-dvh lg:flex">
          <Sidebar />
          <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
            <TopBar />
            <main className="flex flex-1 flex-col">{children}</main>
          </div>
        </div>
      </body>
    </html>
  );
}
