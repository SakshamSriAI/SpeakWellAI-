import { PracticeDashboard } from "@/components/practice/PracticeDashboard";
import { PracticeHeader } from "@/components/practice/PracticeHeader";

export default function PracticePage() {
  return (
    <div className="paper-grain min-h-screen flex flex-col bg-bg text-ink">
      <PracticeHeader backHref="/" backLabel="Back to home" />
      <main className="flex-1">
        <PracticeDashboard />
      </main>
    </div>
  );
}
