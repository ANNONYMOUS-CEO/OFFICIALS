"use client";
import { useParams } from "next/navigation";
import ApplicantList from "../../../../components/ApplicantList";

export default function MyJobApplicants() {
  const params = useParams() as { id: string };
  return <ApplicantList jid={params.id} back={{ href: "/jobs/mine", label: "Back to my jobs" }} hireText="They will be told and you can contact them to agree the work." onDenied={() => (location.href = "/jobs/mine")} />;
}
