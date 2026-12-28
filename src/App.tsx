import { LucideProvider } from "lucide-react";
import { Board } from "@/components/board";
import { Header } from "@/components/header";
import { ThemeEffect } from "@/components/theme";
import { DataProvider } from "@/data";

export function App() {
  return (
    <DataProvider>
      <LucideProvider strokeWidth={1.5}>
        <ThemeEffect />
        <Header />
        <Board />
      </LucideProvider>
    </DataProvider>
  );
}
