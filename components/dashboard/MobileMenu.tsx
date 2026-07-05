"use client";

import { Menu } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { LogoutButton } from "./LogoutButton";

export function MobileMenu({ email }: { email: string }) {
  return (
    <div className="md:hidden">
      <Sheet>
        <SheetTrigger>
          <Menu className="h-6 w-6" />
        </SheetTrigger>
        <SheetContent side="left">
          <SheetHeader>
            <SheetTitle>Menu</SheetTitle>
          </SheetHeader>
          <div className="py-4">
            <p className="text-sm text-gray-500 mb-4">{email}</p>
            <LogoutButton />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
