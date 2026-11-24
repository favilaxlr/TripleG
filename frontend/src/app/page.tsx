import { BeforeAfter } from "@/components/landing/BeforeAfter";
import { Footer } from "@/components/landing/Footer";
import { Hero } from "@/components/landing/Hero";
import { Navbar } from "@/components/landing/Navbar";
import { Plans } from "@/components/landing/Plans";
import { QuoteForm } from "@/components/landing/QuoteForm";
import { ServicesBento } from "@/components/landing/ServicesBento";

export default function HomePage() {
  return (
    <>
      <Navbar />
      <main>
        <Hero />
        <ServicesBento />
        <BeforeAfter />
        <Plans />
        <QuoteForm />
      </main>
      <Footer />
    </>
  );
}
