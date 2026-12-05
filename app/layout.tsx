import { WorkshopProvider } from "@/components/workshop-context";
import type { Metadata } from "next";
import { Inter, Noto_Sans_TC } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const noto = Noto_Sans_TC({
  variable: "--font-noto",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

export const metadata: Metadata = {
  title: "Talespec",
  description: "從領域故事到故事地圖、實例對照，以及帶句子編號的驗收例子。",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-TW">
      <body className={`${inter.variable} ${noto.variable} antialiased`}>
        <WorkshopProvider>{children}</WorkshopProvider>
      </body>
    </html>
  );
}
