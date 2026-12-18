"use client";
import { useParams } from "next/navigation";
import ListingForm from "../../../components/ListingForm";
export default function Edit() { const { id } = useParams() as { id: string }; return <ListingForm id={id} />; }
