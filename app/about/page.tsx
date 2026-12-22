import type { Metadata } from "next";
export const metadata: Metadata = { title: "How Officials works", description: "Find trusted people, businesses and jobs, and run your profile, shop or company in one app." };
export default function About() {
  return (
    <div className="card doc">
      <h1>How Officials works</h1>
      <p>Officials is one app for three kinds of people: individuals, businesses and professionals, and companies. Pick your type when you sign up. You can use everything from your device, tablet or computer.</p>
      <h2>Individuals</h2>
      <ul>
        <li>Build a profile and CV once, then print them or send them.</li>
        <li>Write application, resignation and request letters from ready forms.</li>
        <li>Make passport photos and profile photos in the Photo studio.</li>
        <li>Tick “Show me in the feed” if you want employers and customers to find you.</li>
      </ul>
      <h2>Businesses and professionals</h2>
      <ul>
        <li>Get a public page for your work, products and services, with a QR code for your printed cards.</li>
        <li>Design business cards, flyers and logos in the Studio.</li>
        <li>Be found by search, by location and by voice. Customers can message you, get directions and leave reviews.</li>
      </ul>
      <h2>Companies</h2>
      <ul>
        <li>Add your team and give people roles: member, HR or approver.</li>
        <li>Send letters for approval and stamp them with your company stamp or a scanned signature. Anyone can check a letter is genuine by scanning its QR code.</li>
        <li>Post jobs, receive applications, shortlist and hire.</li>
      </ul>
      <h2>Staying safe</h2>
      <ul>
        <li>Never pay anyone to “secure” a job. Real employers do not ask applicants for money.</li>
        <li>Meet in a public place and check a business’s reviews before you pay in advance.</li>
        <li>See something wrong? Use <strong>Report</strong> on any page, person, job or review. Our team reviews reports.</li>
      </ul>
      <p><a className="btn" href="/">Browse the feed</a> <a className="btn" href="/register">Create an account</a></p>
    </div>
  );
}
