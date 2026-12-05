import { WorkshopProvider } from "@/components/workshop-context";
import type { Metadata } from "next";
import { Fraunces, Noto_Sans_TC } from "next/font/google";
import "./globals.css";

const noto = Noto_Sans_TC({
  variable: "--font-noto",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "說書桌",
  description: "跟領域專家一起說領域故事，再帶到故事地圖、實例對照和看得懂的驗收例子。",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-TW">
      <body className={`${noto.variable} ${fraunces.variable} antialiased`}>
        <WorkshopProvider>{children}</WorkshopProvider>
      </body>
    </html>
  );
}
