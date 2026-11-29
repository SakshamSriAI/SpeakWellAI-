import { PracticeHeader } from "@/components/practice/PracticeHeader";
import { ProfileView } from "@/components/profile/ProfileView";

export default function ProfilePage() {
  return (
    <div className="paper-grain min-h-screen flex flex-col bg-bg text-ink">
      <PracticeHeader backHref="/practice" backLabel="Practice Studio" />
      <main className="flex-1">
        <ProfileView />
      </main>
    </div>
  );
}
