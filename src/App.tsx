import { LucideProvider } from "lucide-react";
import { Header } from "@/components/header";
import { Inbox } from "@/components/inbox";
import { Matrix } from "@/components/matrix";
import { ThemeEffect } from "@/components/theme";
import { DataProvider } from "@/data";

export function App() {
  return (
    <DataProvider>
      <LucideProvider strokeWidth={1.5}>
        <ThemeEffect />
        <Header />
        <main className="mx-auto grid max-w-6xl items-start gap-4 px-4 pb-16 sm:px-6 lg:grid-cols-[minmax(280px,340px)_1fr]">
          <Inbox />
          <Matrix />
        </main>
      </LucideProvider>
    </DataProvider>
  );
}
