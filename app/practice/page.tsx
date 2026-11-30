import { PracticeDashboard } from "@/components/practice/PracticeDashboard";
import { PracticeHeader } from "@/components/practice/PracticeHeader";

export default function PracticePage() {
  return (
    <div className="paper-grain min-h-screen flex flex-col bg-[#F5EFE6] text-[#161917] dark:bg-bg dark:text-ink">
      <PracticeHeader backHref="/" backLabel="Back to home" />
      <main className="flex-1">
        <PracticeDashboard />
      </main>
    </div>
  );
}
