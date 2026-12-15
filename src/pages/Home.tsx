import Layout from "../components/Layout";
import Hero from "../components/Hero";
import { ChristmasCampaignBanner } from "../components/ChristmasCampaign";
import Marquee from "../components/Marquee";
import ServicesGrid from "../components/ServicesGrid";
import Products from "../components/Products";
import VyomiraSection from "../components/VyomiraSection";
import ReelSection from "../components/ReelSection";
import Process from "../components/Process";
import Pricing from "../components/Pricing";
import FAQ from "../components/FAQ";
import InsightsSection from "../components/InsightsSection";
import CtaBand from "../components/CtaBand";
import ContactSection from "../components/ContactSection";

export default function Home() {
  return (
    <Layout>
      <Hero />
      <ChristmasCampaignBanner />
      <section id="christmas-offers" className="christmas-offers-showcase" aria-label="Christmas and New Year special offers">
        <div className="christmas-offers-inner">
          <p className="christmas-offers-kicker">✦ LIMITED-TIME FESTIVE EDITION · 2026–27 ✦</p>
          <h2>Christmas &amp; New Year Special Offers</h2>
          <p className="christmas-offers-intro">A little more room in your budget. A lot more room to grow.</p>
          <div className="christmas-offer-cards">
            <article className="christmas-offer-card christmas-offer-voice"><span className="christmas-offer-icon">✧</span><p>AI Voice Agents</p><del>$1,000</del><strong>$799</strong><small>AI-powered calling, bookings and customer support.</small><a href="https://wa.me/916359982596?text=Hi%20Cloudisoft%2C%20I%27d%20like%20to%20claim%20the%20AI%20Voice%20Agent%20Christmas%20offer." target="_blank" rel="noopener noreferrer">Claim offer ↗</a></article>
            <article className="christmas-offer-card christmas-offer-web"><span className="christmas-offer-icon">⌘</span><p>Business Websites</p><del>$200</del><strong>$69</strong><small>Free domain for 1 year + 2 business emails free for 1 year. Hosting separate.</small><a href="https://wa.me/916359982596?text=Hi%20Cloudisoft%2C%20I%27d%20like%20to%20claim%20the%20Business%20Website%20Christmas%20offer." target="_blank" rel="noopener noreferrer">Claim offer ↗</a></article>
            <article className="christmas-offer-card christmas-offer-commerce"><span className="christmas-offer-icon">▣</span><p>E-commerce Websites</p><del>$500</del><strong>$350</strong><small>Turn visitors into customers with a store built for your business.</small><a href="https://wa.me/916359982596?text=Hi%20Cloudisoft%2C%20I%27d%20like%20to%20claim%20the%20E-commerce%20Website%20Christmas%20offer." target="_blank" rel="noopener noreferrer">Claim offer ↗</a></article>
          </div>
          <p className="christmas-offers-terms">Limited-time offer · Terms apply · Claim before 5 January 2027</p>
        </div>
      </section>

      <Marquee />
      <ServicesGrid />
      <ReelSection />
      <Products />
      <VyomiraSection />
      <Process />
      <Pricing />
      <InsightsSection />
      <FAQ />
      <CtaBand />
      <ContactSection />
    </Layout>
  );
}
