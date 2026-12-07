import { PracticeHeader } from "@/components/practice/PracticeHeader";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";

export default function ResetPasswordPage() {
  return (
    <div className="paper-grain min-h-screen flex flex-col bg-bg text-ink">
      <PracticeHeader backHref="/progress" backLabel="Dashboard" />
      <main className="flex-1 px-4 py-12 sm:px-6 sm:py-16">
        <ResetPasswordForm />
      </main>
    </div>
  );
}
