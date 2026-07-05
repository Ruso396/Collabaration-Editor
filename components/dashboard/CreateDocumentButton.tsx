"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

type CreateDocumentButtonProps = React.ComponentProps<typeof Button>;

export function CreateDocumentButton(props: CreateDocumentButtonProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);

  const handleCreate = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/documents", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ title: "Untitled Document" }),
      });

      if (!res.ok) throw new Error("Failed to create document");

      const doc = await res.json();
      router.push(`/documents/${doc.id}`);
    } catch (error) {
      console.error(error);
      setIsLoading(false);
    }
  };

  return (
    <Button onClick={handleCreate} disabled={isLoading} {...props}>
      <Plus className="mr-2 h-4 w-4" />
      {isLoading ? "Creating..." : "New Document"}
    </Button>
  );
}
