"use client";

import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useEffect, useState, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/store/db";

interface EditorProps {
  initialContent?: string;
  documentId: string;
  readOnly?: boolean;
  initialVersion?: number;
}

interface PresenceUser {
  id: string;
  email?: string | null;
}

export function Editor({ initialContent, documentId, readOnly = false, initialVersion = 1 }: EditorProps) {
  const [isOnline, setIsOnline] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [pendingChanges, setPendingChanges] = useState(false);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [presenceUsers, setPresenceUsers] = useState<PresenceUser[]>([]);
  const [currentVersion, setCurrentVersion] = useState(initialVersion);
  const isLocalChangeRef = useRef(false);

  const editor = useEditor({
    extensions: [StarterKit],
    content: initialContent || "<p>Start typing here...</p>",
    editable: !readOnly,
    editorProps: {
      attributes: {
        class: "prose prose-sm sm:prose lg:prose-lg xl:prose-2xl mx-auto focus:outline-none min-h-[500px] border p-4 rounded-md bg-white text-black",
      },
    },
    onUpdate: ({ editor }) => {
      if (!isLocalChangeRef.current) {
        const html = editor.getHTML();
        handleAutosave(html);
      }
    },
  });

  const handleAutosave = useCallback(async (content: string) => {
    setPendingChanges(true);
    const timestamp = Date.now();

    if (!documentId || typeof documentId !== "string") {
      console.error("Invalid documentId", documentId);
      return;
    }
    console.log("documentId for db.documents.get:", documentId, "TYPE:", typeof documentId);
    const existingDoc = await db.documents.get(documentId);

console.log("documentId for db.documents.put:", documentId, "TYPE:", typeof documentId);
await db.documents.put({
id: documentId,
title: existingDoc?.title ?? "Document",
content,
updatedAt: timestamp,
version: existingDoc?.version ? existingDoc.version + 1 : initialVersion,
});

console.log("documentId for db.syncQueue.add:", documentId, "TYPE:", typeof documentId);
await db.syncQueue.add({
  documentId,
      operation: JSON.stringify({ content, timestamp }),
      timestamp,
      synced: false
    });
  }, [documentId, initialVersion]);

  // This master effect synchronizes all incoming props with the editor's state.
  useEffect(() => {
    if (!editor) {
      return;
    }

    // Sync version
    setCurrentVersion(initialVersion);

    // Sync editability
    editor.setEditable(!readOnly);

    // Sync content
    if (initialContent !== undefined) {
      const isSame = editor.getHTML() === initialContent;

      if (!isSame) {
        isLocalChangeRef.current = true;
        
        let chain = editor.chain().setContent(initialContent, false);
        if (!readOnly) {
          chain = chain.focus('end');
        }
        chain.run();

        isLocalChangeRef.current = false;
      } else if (!readOnly && !editor.isFocused) {
        // If content is the same but editor is not focused, focus it.
        editor.commands.focus('end');
      }
    }
  }, [initialContent, initialVersion, readOnly, editor]);

  useEffect(() => {
    if (!editor) return;
    
    const interval = setInterval(async () => {
      if (!isOnline) return;

      console.log("documentId for db.syncQueue.where:", documentId, "TYPE:", typeof documentId);
      const pendingOps = await db.syncQueue.where({ documentId, synced: false }).toArray();
      
      if (pendingOps.length > 0) {
        setIsSyncing(true);
        try {
          const ops = pendingOps.map(op => JSON.parse(op.operation));
          if (!documentId) return;
          console.log("documentId for fetch /api/documents/.../sync (post):", documentId, "TYPE:", typeof documentId);
          const res = await fetch(`/api/documents/${documentId}/sync`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ operations: ops })
          });
          
          if (res.ok) {
            const data = await res.json();
            setCurrentVersion(data.version || currentVersion);
            for (const op of pendingOps) {
              console.log("documentId during db.syncQueue.update loop:", documentId, "TYPE:", typeof documentId);
              await db.syncQueue.update(op.id!, { synced: true });
            }
            setPendingChanges(false);
          }
        } catch (error) {
          console.error("Sync failed", error);
        } finally {
          setIsSyncing(false);
        }
      }
      
      if (!documentId) return;
      console.log("documentId for fetch /api/documents/.../sync (get):", documentId, "TYPE:", typeof documentId);
      const res = await fetch(`/api/documents/${documentId}/sync?version=${currentVersion}`);
      if (res.ok) {
        const data = await res.json();
        if (data.needsUpdate && data.content && editor) {
          isLocalChangeRef.current = true;
          editor.commands.setContent(data.content);
          isLocalChangeRef.current = false;
          setCurrentVersion(data.version);
        }
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [documentId, isOnline, currentVersion, editor]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    const interval = setInterval(async () => {
      if (!isOnline) return;
      if (!documentId) return;
      console.log("documentId for fetch /api/documents/.../presence (get):", documentId, "TYPE:", typeof documentId);
      try {
        const res = await fetch(`/api/documents/${documentId}/presence`);
        if (res.ok) {
          const data = await res.json();
          setPresenceUsers(data.users || []);
        }
      } catch {
        // ignore presence fetch errors
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [documentId, isOnline]);

  useEffect(() => {
    if (isOnline && documentId) {
      if (!documentId) return;
      console.log("documentId for fetch /api/documents/.../presence (post):", documentId, "TYPE:", typeof documentId);
      fetch(`/api/documents/${documentId}/presence`, { method: "POST" }).catch(() => {});
    }
  }, [documentId, isOnline]);

  const handleAiAction = async (action: string) => {
    if (!editor || isAiLoading || readOnly) return;

    const { from, to } = editor.state.selection;
    const selectedText = editor.state.doc.textBetween(from, to, " ");
    
    if (!selectedText) {
      alert("Please select some text first.");
      return;
    }

    setIsAiLoading(true);
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, text: selectedText })
      });

      if (!res.ok) throw new Error("AI request failed");

      const data = await res.json();
      if (data.result) {
        editor.chain().focus().deleteSelection().insertContent(data.result).run();
      }
    } catch (error) {
      console.error(error);
      alert("Failed to process AI action");
    } finally {
      setIsAiLoading(false);
    }
  };

  return (
    <div className="w-full mx-auto">
      <div className="flex gap-4 mb-2 text-sm font-medium">
        <span className={isOnline ? "text-green-600" : "text-red-600"}>
          {isOnline ? "● Online" : "○ Offline"}
        </span>
        {isSyncing && <span className="text-blue-600">↻ Syncing...</span>}
        {pendingChanges && !isSyncing && <span className="text-orange-600">⚠ Pending Changes</span>}
        {presenceUsers.length > 0 && (
          <span className="text-purple-600">
            👥 {presenceUsers.map(u => u.email?.split("@")[0] || "User").join(", ")}
          </span>
        )}
      </div>

      <div className="border border-gray-200 rounded-lg shadow-sm bg-white overflow-hidden">
        {!readOnly && (
          <div className="bg-gray-50 border-b border-gray-200 p-2 flex flex-wrap gap-2 items-center">
            <Button 
              size="sm"
              variant={editor?.isActive("bold") ? "secondary" : "outline"}
              onClick={() => editor?.chain().focus().toggleBold().run()}
            >
              Bold
            </Button>
            <Button 
              size="sm"
              variant={editor?.isActive("italic") ? "secondary" : "outline"}
              onClick={() => editor?.chain().focus().toggleItalic().run()}
            >
              Italic
            </Button>
            
            <div className="w-px h-6 bg-gray-300 mx-2" />
            
            <span className="text-xs font-semibold text-gray-500 uppercase">AI:</span>
            <Button size="sm" variant="outline" disabled={isAiLoading} onClick={() => handleAiAction("improve")}>
              Improve
            </Button>
            <Button size="sm" variant="outline" disabled={isAiLoading} onClick={() => handleAiAction("rewrite")}>
              Rewrite
            </Button>
            <Button size="sm" variant="outline" disabled={isAiLoading} onClick={() => handleAiAction("grammar")}>
              Fix Grammar
            </Button>
            <Button size="sm" variant="outline" disabled={isAiLoading} onClick={() => handleAiAction("summarize")}>
              Summarize
            </Button>
            <Button size="sm" variant="outline" disabled={isAiLoading} onClick={() => handleAiAction("translate")}>
              Translate
            </Button>
            {isAiLoading && <span className="text-xs text-gray-500">Processing...</span>}
          </div>
        )}
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}