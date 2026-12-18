"use client";
import { useParams } from "next/navigation";
import ApplicantList from "../../../../../components/ApplicantList";

export default function Applicants() {
  const params = useParams() as { id: string; jid: string };
  return <ApplicantList jid={params.jid} back={{ href: `/company/${params.id}/jobs`, label: "Back to jobs" }} hireText="They will be invited to join your company and must accept." onDenied={() => (location.href = `/company/${params.id}`)} />;
}
