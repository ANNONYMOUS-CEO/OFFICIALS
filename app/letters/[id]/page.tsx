"use client";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "../../../lib/api";

export default function ViewLetter() {
  const params = useParams() as { id: string };
  const [l, setL] = useState<any>(null);
  const [error, setError] = useState("");
  useEffect(() => { api(`/letters/${params.id}`).then(setL).catch((e) => setError(e.message)); }, [params.id]);
  if (error) return <p>{error}</p>;
  if (!l) return <p>Loading letter</p>;
  return (
    <>
      <div className="noprint"><a href="/letters">Back to letters</a></div>
      <div className="paper">{l.body}</div>
      <button className="noprint" onClick={() => window.print()}>Print or save as PDF</button>
    </>
  );
}
