import type { Metadata } from "next";
import { Footer } from "@/components/footer";
import { Nav } from "@/components/nav";
import { ISSUES } from "@/lib/links";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "Everything the LeetCode Hints extension sends and keeps.",
  alternates: { canonical: "/privacy" },
};

export default function Privacy() {
  return (
    <>
      <Nav />
      <main id="main" className="shell pb-section pt-40 lg:pt-52">
        <article className="policy max-w-[44rem]">
          <h1 className="text-title">Privacy policy</h1>
          <p className="!mt-6 text-soft">Last updated 31 December 2026</p>
          <p>LeetCode Hints is a browser extension that gives hints for LeetCode problems and reviews your code when you ask. This page lists everything it sends and keeps. Nothing is sent until you press &quot;Start using hints&quot;.</p>

          <h2>What is sent</h2>
          <ul>
            <li><strong>The problem you have open</strong> (title, difficulty and description), when you open the card. We use it to find or write its hints.</li>
            <li><strong>The code in your editor</strong>, only when you press &quot;Check my code&quot;. When you ask for a solution, we send the problem&apos;s starter code, not yours.</li>
            <li><strong>Anonymous activity</strong>: hints opened, code checks, problems solved, whether you rated a hint or rejected a mistake label, how many hints you needed when you solve a problem again, and a signal every two minutes while the card is open.</li>
          </ul>

          <h2>What is kept</h2>
          <ul>
            <li><strong>We do not store your code.</strong> We keep the short review for 24 hours, filed under a fingerprint of the code that cannot be turned back into it, so checking the same code again is instant.</li>
            <li><strong>Hints and solutions</strong> are stored and shared with everyone who opens the same problem. They contain nothing about you.</li>
            <li><strong>A random ID for your install</strong>, with its activity counts and the times it was first and last active. We use it to apply daily limits and to count users. It is not linked to your name, email or LeetCode account, and we do not ask for them.</li>
            <li><strong>Your IP address is not stored.</strong> We keep a scrambled form of it for up to 24 hours, to stop abuse.</li>
            <li><strong>On your own device</strong>: the hints you have opened, the types of mistakes found in your code, the problems you solved, their review dates, and where you placed the card. We cannot see this history. You can delete it with &quot;Delete history&quot; under &quot;Your patterns&quot;, or by removing the extension.</li>
          </ul>

          <h2>Who else handles it</h2>
          <ul>
            <li><strong>Google Gemini</strong> receives the problem and, for a code check, your code, so it can write the reply. We use Google&apos;s free tier, where Google may use what it receives to improve its products, and its human reviewers may read it. Do not check code that is private or belongs to your employer.</li>
            <li><strong>Vercel</strong> runs our server and <strong>Upstash</strong> hosts our database. Vercel keeps standard request logs, which can include IP addresses, for a limited time.</li>
          </ul>
          <p>We do not sell data, show ads, or share data with anyone else.</p>

          <h2>Chrome Web Store user data policy</h2>
          <p>Our use of information received from the extension follows the Chrome Web Store User Data Policy, including the Limited Use requirements.</p>

          <h2>Questions or deletion</h2>
          <p>Open an issue on <a href={ISSUES} className="text-link">GitHub</a>. Issues are public, so leave out anything private.</p>
          <p>To delete what we keep about your install, press &quot;Delete history&quot; under &quot;Your patterns&quot;. It removes the history on your device, your activity counts on our server, and your random ID. Do this before you remove the extension, because afterwards we cannot tell which counts were yours. Daily limit counters disappear within 24 hours. Overall totals stay, because they are not linked to anyone.</p>
        </article>
      </main>
      <Footer />
    </>
  );
}
