import type { Metadata } from "next";
export const metadata: Metadata = { title: "Privacy policy" };
export default function Privacy() {
  return (
    <div className="card doc">
      <h1>Privacy policy</h1>
      <p className="draft"><strong>Draft.</strong> Have a lawyer review this policy against the Nigeria Data Protection Act 2023 before you rely on it.</p>
      <p className="muted">Last updated: December 2026</p>
      <p>UASE Tech Studio Ltd (“we”) runs Officials. This page says what we collect, why, who helps us run the app, and how you can control your information.</p>
      <h2>What we collect</h2>
      <ul>
        <li><strong>Account:</strong> email, username and a scrambled (hashed) password. We never see your password.</li>
        <li><strong>What you add:</strong> profile details, photo, CV, letters, business pages and items, jobs, applications, reviews, messages, company team and roles, signature and stamp images.</li>
        <li><strong>Location:</strong> only the address or map point you type for a business page, and your position when you tap “Near me” to search. We do not track you in the background.</li>
        <li><strong>Phone alerts:</strong> if you allow them, a device token so we can send you notifications.</li>
        <li><strong>Technical:</strong> your IP address is used briefly to limit abuse such as repeated login attempts.</li>
      </ul>
      <h2>What other people can see</h2>
      <ul>
        <li>Your profile appears in the feed only if you tick “Show me in the feed”. Your phone number and location are shown only if you choose to show them.</li>
        <li>Business pages, job posts and reviews are public. Messages are visible only to the people in the chat.</li>
        <li>When you apply for a job, the company sees your name, photo, headline, about, skills, location and CV, and your phone and email only if you choose to share them.</li>
      </ul>
      <h2>Why we use it</h2>
      <p>To run the app: sign you in, show your pages, match search results, deliver messages and alerts, send confirmation and password-reset emails, and keep the app safe (reports, moderation, abuse limits). We do not sell your information and we do not show adverts.</p>
      <h2>Who helps us run it</h2>
      <ul>
        <li>Hosting: Render (server) and Vercel (website).</li>
        <li>Database: MongoDB Atlas.</li>
        <li>Photos: Cloudinary.</li>
        <li>Email: Resend.</li>
        <li>Phone alerts: Google Firebase Cloud Messaging.</li>
      </ul>
      <p>These providers process information only to provide their service to us. Some of them store data outside Nigeria.</p>
      <h2>How long we keep it</h2>
      <p>For as long as your account exists. Password-reset and confirmation links expire within a day. Records a company keeps, such as a letter you sent inside a company you did not own, belong to that company and stay with it.</p>
      <h2>Your choices and rights</h2>
      <ul>
        <li>Edit your profile, photo and pages at any time, or hide yourself from the feed.</li>
        <li><strong>Delete your account</strong> on your Account page. This removes your profile, photo, business pages, companies you own with their jobs and letters, reviews, saved items, messages and alerts. You will need your password.</li>
        <li>Ask us what we hold about you, or to correct it, by email.</li>
      </ul>
      <h2>Children</h2>
      <p>Officials is for people aged 18 and over.</p>
      <h2>Contact</h2>
      <p>UASE Tech Studio Ltd, Kpaduma 1, Asokoro Extension, Abuja, Nigeria. <a href="mailto:uasetechstudio@gmail.com">uasetechstudio@gmail.com</a>.</p>
    </div>
  );
}
