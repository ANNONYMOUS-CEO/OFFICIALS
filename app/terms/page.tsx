import type { Metadata } from "next";
export const metadata: Metadata = { title: "Terms of use" };
export default function Terms() {
  return (
    <div className="card doc">
      <h1>Terms of use</h1>
      <p className="draft"><strong>Draft.</strong> Have a lawyer review these terms before you rely on them.</p>
      <p className="muted">Last updated: December 2026</p>
      <p>Officials (“the app”) is run by UASE Tech Studio Ltd, Kpaduma 1, Asokoro Extension, Abuja, Nigeria (“we”, “us”). By creating an account or using the app you agree to these terms.</p>
      <h2>1. Your account</h2>
      <ul>
        <li>You must give a real email address and keep your password private. You are responsible for what happens under your account.</li>
        <li>You must be at least 18 years old to create an account.</li>
        <li>One person, one account. Do not pretend to be someone else or to represent a business or company you do not represent.</li>
      </ul>
      <h2>2. What you post</h2>
      <ul>
        <li>You own what you post (profile, photos, business pages, jobs, reviews). You allow us to store it and show it to other people as the app is meant to work.</li>
        <li>What you post must be true and lawful. Do not post scams, advance-fee or fake job offers, fake reviews, stolen photos, hateful or sexual content, or anything that breaks Nigerian law.</li>
        <li>Pages and profiles you list in the feed, and your reviews, are public.</li>
      </ul>
      <h2>3. Deals between people</h2>
      <p>Officials helps people and businesses find each other. We are not a party to any agreement, sale, hiring or payment between users, and we do not check or guarantee any business, worker, employer or job. Take your own care before you pay, travel or share personal documents.</p>
      <h2>4. Reports and removal</h2>
      <p>Anyone can report content. We may hide or remove content, or suspend an account, that breaks these terms or puts people at risk. If your review or page is removed, you can contact us to ask us to look again.</p>
      <h2>5. Company letters and stamps</h2>
      <p>Letters, stamps and signatures you create in the app are made by you or your company. You must have the right to use any stamp or signature you add. We do not verify that a company or its letters are legally valid beyond showing that a letter was issued through the app.</p>
      <h2>6. Using the app fairly</h2>
      <p>Do not try to break, overload or bypass the app, collect other people’s details in bulk, or send spam through messages.</p>
      <h2>7. Deleting your account</h2>
      <p>You can delete your account at any time from your Account page. This removes your profile, business pages, company and the other things listed in our Privacy Policy.</p>
      <h2>8. Changes and liability</h2>
      <p>We may improve or change the app and these terms; we will update the date above. The app is provided “as is”. To the extent the law allows, we are not responsible for losses caused by other users, by content they post, or by the app being unavailable.</p>
      <h2>9. Contact</h2>
      <p>UASE Tech Studio Ltd, <a href="mailto:uasetechstudio@gmail.com">uasetechstudio@gmail.com</a>. These terms are governed by the laws of the Federal Republic of Nigeria.</p>
    </div>
  );
}
