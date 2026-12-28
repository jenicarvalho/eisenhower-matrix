import { LucideProvider } from "lucide-react";
import { Board } from "@/components/board";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { LocaleProvider } from "@/components/locale";
import { ThemeEffect } from "@/components/theme";
import { DataProvider } from "@/data";

export function App() {
  return (
    <DataProvider>
      <LocaleProvider>
        <LucideProvider strokeWidth={1.5}>
          <ThemeEffect />
          <Header />
          <Board />
          <Footer />
        </LucideProvider>
      </LocaleProvider>
    </DataProvider>
  );
}
