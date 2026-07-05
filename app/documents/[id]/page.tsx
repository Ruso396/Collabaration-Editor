"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Editor } from "@/components/editor/Editor";
import { VersionHistory } from "@/components/editor/VersionHistory";
import { db, OfflineDocument } from "@/lib/store/db";
import { Role } from "@prisma/client";

import { useParams } from "next/navigation";

export default function DocumentPage() {
  const params = useParams();

  const id = Array.isArray(params.id)
    ? params.id[0]
    : (params.id as string);

  if (!id) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        Loading...
      </div>
    );
  }
  const router = useRouter();
  const { data: session, status } = useSession({
    required: true,
    onUnauthenticated() {
      router.push("/login");
    },
  });

  const [document, setDocument] = useState<OfflineDocument | null>(null);
  const [userRole, setUserRole] = useState<Role>("VIEWER");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchDocument() {
      if (!session?.user?.id) return;

      try {
        setLoading(true);

        console.log("ID:", id, "TYPE:", typeof id);
        // 1. Try to load from IndexedDB
        const localDocument = await db.documents.get(id);

        if (localDocument) {
          setDocument(localDocument);
          // Note: Role information is not available offline.
          // We might need a default or last-known role.
          // For now, let's just let it be viewer if not online.
        }

        // 2. Fetch from server to get the latest version and role
        if (navigator.onLine) {
          try {
            const response = await fetch(`/api/documents/${id}`);

            if (response.status === 401 || response.status === 403) {
              router.push("/");
              return;
            }

            if (!response.ok) {
              throw new Error("Failed to fetch document from server.");
            }

            const serverDocument = await response.json();
            
            const isOwner = serverDocument.ownerId === session.user.id;
            const userCollaborator = serverDocument.collaborators.find(
              (c: any) => c.userId === session.user.id
            );
            
            if (!isOwner && !userCollaborator) {
                router.push("/");
                return;
            }

            const role = isOwner ? "OWNER" : userCollaborator?.role || "VIEWER";
            setUserRole(role);

            // 3. Reconcile server and local data
            if (
              !localDocument ||
              serverDocument.version > localDocument.version
            ) {
              const offlineDoc: OfflineDocument = {
                id: serverDocument.id,
                title: serverDocument.title,
                content: serverDocument.content || "",
                updatedAt: new Date(serverDocument.updatedAt).getTime(),
                version: serverDocument.version,
              };
              await db.documents.put(offlineDoc);
              setDocument(offlineDoc);
            } else {
              // Local document is newer or same version, keep it but update title if needed
              if (localDocument.title !== serverDocument.title) {
                  const updatedLocalDoc = { ...localDocument, title: serverDocument.title };
                  await db.documents.put(updatedLocalDoc);
                  setDocument(updatedLocalDoc);
              }
            }
          } catch (e) {
            console.warn("Failed to fetch from server, might be offline.", e);
            if (!localDocument) {
              setError(
                "You are offline and this document is not available locally."
              );
            }
          }
        } else if (!localDocument) {
          setError(
            "You are offline and this document is not available locally."
          );
        }
      } catch (err) {
        console.error("Error fetching document:", err);
        setError("An unexpected error occurred.");
      } finally {
        setLoading(false);
      }
    }

    if (status === "authenticated") {
      fetchDocument();
    }
  }, [id, router, session, status]);

  if (loading && !document) { // Only show full-page loading if no doc is displayed yet
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-lg">Loading document...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-lg text-red-600">{error}</p>
      </div>
    );
  }

  if (!document) {
     return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-lg text-red-600">Document not found.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-gray-50">
      <div className="w-full bg-white border-b px-6 py-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900 truncate flex-1">
          {document.title}
        </h1>
        <div className="flex items-center gap-4">
          <VersionHistory
            documentId={document.id}
            readOnly={userRole === "VIEWER"}
          />
          <div className="text-sm px-3 py-1 bg-gray-100 rounded-full text-gray-600 font-medium">
            Role: {userRole}
          </div>
        </div>
      </div>
      <div className="flex-1 w-full max-w-5xl mx-auto p-4 md:p-6">
        <Editor
          initialContent={document.content || ""}
          documentId={document.id}
          initialVersion={document.version}
          readOnly={userRole === "VIEWER"}
        />
      </div>
    </div>
  );
}
