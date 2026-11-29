import { PracticeHeader } from "@/components/practice/PracticeHeader";
import { ProgressView } from "@/components/progress/ProgressView";

export default function ProgressPage() {
  return (
    <div className="paper-grain min-h-screen flex flex-col bg-bg text-ink">
      <PracticeHeader backHref="/practice" backLabel="Practice Studio" />
      <main className="flex-1">
        <ProgressView />
      </main>
    </div>
  );
}
