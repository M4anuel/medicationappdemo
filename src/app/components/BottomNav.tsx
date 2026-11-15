import { Home, Package, Settings } from "lucide-react";
import type { Tab } from "../types";

interface BottomNavProps {
  tab: Tab;
  onTabChange: (tab: Tab) => void;
}

export function BottomNav({ tab, onTabChange }: BottomNavProps) {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 flex items-center justify-between border-t border-border bg-[#fffaf1]/95 p-2 backdrop-blur">
      <button onClick={() => onTabChange("cabinet")} className={`flex-1 rounded-2xl py-3 ${tab === "cabinet" ? "bg-secondary" : ""}`}><Package className="mx-auto" /></button>
      <button onClick={() => onTabChange("home")} className={`flex-1 rounded-2xl py-3 ${tab === "home" ? "bg-primary text-white" : ""}`}><Home className="mx-auto" /></button>
      <button onClick={() => onTabChange("settings")} className={`flex-1 rounded-2xl py-3 ${tab === "settings" ? "bg-secondary" : ""}`}><Settings className="mx-auto" /></button>
    </nav>
  );
}
