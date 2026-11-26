import type { Metadata } from "next";
import Nav from "@/components/landing/Nav";
import Hero from "@/components/landing/Hero";
import Features from "@/components/landing/Features";
import HowItWorks from "@/components/landing/HowItWorks";
import Faq from "@/components/landing/Faq";
import CtaClose from "@/components/landing/CtaClose";
import Footer from "@/components/landing/Footer";
import LandingJsonld from "@/components/landing/Jsonld";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function Home() {
  return (
    <>
      <LandingJsonld />
      <Nav />
      <main id="main" className="flex-1">
        <Hero />
        <Features />
        <HowItWorks />
        <Faq />
        <CtaClose />
      </main>
      <Footer />
    </>
  );
}
