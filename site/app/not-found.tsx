import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/footer";
import { Nav } from "@/components/nav";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <>
      <Nav />
      <main id="main" className="shell flex min-h-[72svh] flex-col justify-center pt-bar">
        <h1 className="text-title">This page doesn’t exist</h1>
        <p className="mt-6 max-w-[30rem] text-lead text-soft">The address may be mistyped, or the page may have moved.</p>
        <p className="mt-8"><Link href="/" className="text-link inline-flex min-h-11 items-center text-lead">Go to the home page</Link></p>
      </main>
      <Footer />
    </>
  );
}
