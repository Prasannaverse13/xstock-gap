"use client";
import { useCallback, useEffect, useState } from "react";
import type { Board } from "@/lib/board";
import { api } from "@/lib/tx";

export function useBoard(pollMs = 90_000) {
  const [b, setB] = useState<Board | null>(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setErr(""); setLoading(true);
    try { setB(await api<Board>("/api/xstock/board")); } catch (e: any) { setErr(e.message); } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); const t = setInterval(load, pollMs); return () => clearInterval(t); }, [load, pollMs]);
  return { b, err, loading, load };
}
