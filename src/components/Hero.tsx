import VoiceDemo from "./VoiceDemo";
import { ArrowRight, Play } from "./Icons";

export default function Hero() {
  const playDemo = () => {
    document.getElementById("demo")?.scrollIntoView({ behavior: "smooth", block: "center" });
    window.dispatchEvent(new Event("cloudi:play-demo"));
  };

  return (
    <section id="home" className="christmas-hero christmas-hero-reference relative isolate overflow-hidden pt-28 sm:pt-32 lg:pt-36">
      <div className="christmas-hero-scene" aria-hidden="true">
        <div className="christmas-cabin cabin-left"><i /><b /><span /></div>
        <div className="christmas-mountain mountain-one" />
        <div className="christmas-mountain mountain-two" />
        <div className="christmas-aurora" />
        <div className="christmas-moon-disc" />
        <div className="christmas-ai-gate"><div className="gate-logo">CLOUDISOFT</div><strong>AI LAND</strong><span>✦</span></div>
        <div className="christmas-cabin cabin-right"><i /><b /><span /></div>
        <div className="christmas-pine pine-left">🎄</div>
        <div className="christmas-pine pine-right">🎄</div>
        <div className="christmas-snow-ground" />
      </div>

      <div className="section relative z-10">
        <div className="christmas-hero-topline"><span>✦</span> CHRISTMAS &amp; NEW YEAR CAMPAIGN 2026–27 <span>✦</span></div>
        <div className="christmas-hero-grid">
          <div className="christmas-hero-message">
            <h1>Run Your Business Smarter,<br/>Grow with Confidence and<br/>Enjoy a <em>Happier Christmas.</em><span className="christmas-heart">♡</span></h1>
            <p>Let Cloudisoft take care of the technology — from automation to growth — so you can focus on what truly matters this season: <b>your team, your family and the bigger dreams for 2027.</b></p>
            <div className="christmas-hero-actions">
              <a href="#christmas-offers" className="btn-primary">Explore Festive Offers <ArrowRight /></a>
              <a href="#contact" className="btn-secondary">♧ Let’s Talk Your Goals</a>
            </div>
            <div className="christmas-hero-benefits">
              <span>♧<small>AI Voice<br/>Agents</small></span><span>▤<small>Automation<br/>&amp; CRM</small></span><span>☁<small>Cloud<br/>&amp; Security</small></span><span>⌘<small>Website<br/>Development</small></span><span>🛒<small>E-Commerce<br/>Solutions</small></span>
            </div>
          </div>
          <div className="christmas-hero-demo-wrap">
            <div className="christmas-demo-labels"><span>● Websites <b>$200+</b></span><span>✦ AI voice <b>24/7</b></span></div>
            <div id="demo" className="christmas-demo-card"><VoiceDemo /></div>
            <div className="christmas-demo-note">Your AI team, ready when your customers need you.</div>
          </div>
        </div>
      </div>
    </section>
  );
}
