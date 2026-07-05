"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MoreVertical, Trash, Edit2, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function DocumentMenu({ docId, title, isOwner }: { docId: string, title: string, isOwner: boolean }) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this document?")) return;
    try {
      await fetch(`/api/documents/${docId}`, { method: "DELETE" });
      router.refresh();
    } catch (e) {
      console.error(e);
    }
  };

  const handleRename = async () => {
    const newTitle = prompt("Enter new title:", title);
    if (!newTitle || newTitle === title) return;
    try {
      await fetch(`/api/documents/${docId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: newTitle }),
      });
      router.refresh();
    } catch (e) {
      console.error(e);
    }
  };

  const handleShare = async () => {
    const email = prompt("Enter email to share with:");
    if (!email) return;
    const role = prompt("Enter role (EDITOR or VIEWER):", "VIEWER");
    if (!role) return;
    try {
      await fetch(`/api/documents/${docId}/share`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, role: role.toUpperCase() }),
      });
      alert("Shared successfully!");
    } catch (e) {
      console.error(e);
      alert("Failed to share.");
    }
  };

  return (
    <div className="relative">
      <Button variant="ghost" size="icon" onClick={() => setIsOpen(!isOpen)}>
        <MoreVertical className="h-4 w-4" />
      </Button>
      {isOpen && (
        <div className="absolute right-0 mt-2 w-48 bg-white border rounded-md shadow-lg z-10 py-1">
          {isOwner && (
            <>
              <button onClick={handleRename} className="w-full text-left px-4 py-2 text-sm hover:bg-gray-100 flex items-center">
                <Edit2 className="h-4 w-4 mr-2" /> Rename
              </button>
              <button onClick={handleShare} className="w-full text-left px-4 py-2 text-sm hover:bg-gray-100 flex items-center">
                <Share2 className="h-4 w-4 mr-2" /> Share
              </button>
              <button onClick={handleDelete} className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-gray-100 flex items-center">
                <Trash className="h-4 w-4 mr-2" /> Delete
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
