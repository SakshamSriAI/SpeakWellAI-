import { PracticeHeader } from "@/components/practice/PracticeHeader";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export default function ForgotPasswordPage() {
  return (
    <div className="paper-grain min-h-screen flex flex-col bg-bg text-ink">
      <PracticeHeader backHref="/login" backLabel="Log in" />
      <main className="flex-1 px-4 py-12 sm:px-6 sm:py-16">
        <ForgotPasswordForm />
      </main>
    </div>
  );
}
