import { ReactNode } from "react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { LogoutButton } from "@/components/dashboard/LogoutButton";
import { MobileMenu } from "@/components/dashboard/MobileMenu";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b bg-background sticky top-0 z-10">
        <div className="container mx-auto flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="font-bold text-xl tracking-tight">
            CollaborativeEditor
          </Link>
          <div className="hidden md:flex items-center gap-4">
            <span className="text-sm text-muted-foreground">
              {session.user?.email}
            </span>
            <LogoutButton />
          </div>
          <MobileMenu email={session.user?.email ?? ""} />
        </div>
      </header>
      <main className="flex-1 bg-muted/20">
        {children}
      </main>
    </div>
  );
}
