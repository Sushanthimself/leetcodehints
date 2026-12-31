import { Closing } from "@/components/closing";
import { Exploded } from "@/components/exploded";
import { Footer } from "@/components/footer";
import { Hero } from "@/components/hero";
import { Ladder } from "@/components/ladder";
import { Nav } from "@/components/nav";
import { OnThePage } from "@/components/on-the-page";
import { Pricing } from "@/components/pricing";
import { Proof } from "@/components/proof";
import { ReturnDates } from "@/components/return-dates";
import { SameMistake } from "@/components/same-mistake";

export default function Home() {
  return (
    <>
      <Nav />
      <main id="main">
        <Hero />
        <OnThePage />
        <Exploded />
        <div id="features">
          <Ladder />
          <SameMistake />
          <ReturnDates />
        </div>
        <Proof />
        <Pricing />
        <Closing />
      </main>
      <Footer />
    </>
  );
}
