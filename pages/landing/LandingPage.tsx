
import React, { useState, useEffect, useRef } from 'react';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import HowItWorks from './components/HowItWorks';
import Audience, { AudienceName } from './components/Audience';
import SampleTest from './components/SampleTest';
import Courses from './components/Courses';
import Predictor from './components/Predictor';
import Parents from './components/Parents';
import Why from './components/Why';
import Pricing from './components/Pricing';
import Proof from './components/Proof';
import Faculty from './components/Faculty';
import Faq from './components/Faq';
import Contact from './components/Contact';
import Footer from './components/Footer';
import { ChevronUpIcon } from '../../components/icons';
import { NAV_LINKS, SHOW_TEAM_SECTION } from '../../constants';
import { useSectionScroll, useRevealOnScroll, useSpotlight, ScrollProgress } from './motion';
import { ALL_FEATURES, FeaturesContext, LIVE_FEATURES } from './features';
import { focusRing } from './ui';

/** `preview` shows admins the complete page, with every feature switch on. */
const LandingPage: React.FC<{ preview?: boolean }> = ({ preview = false }) => {
  const features = preview ? ALL_FEATURES : { ...LIVE_FEATURES, preview: false };
  const [activeSection, setActiveSection] = useState('home');
  const [audience, setAudience] = useState<AudienceName>('institutes');
  const [showBackToTop, setShowBackToTop] = useState(false);
  // Set by a programme's "Ask about" button or "Get a quote"; pre-fills the contact form.
  const [enquiry, setEnquiry] = useState<{ message: string; at: number } | null>(null);
  
  const sectionRefs = {
    home: useRef<HTMLDivElement>(null),
    how: useRef<HTMLDivElement>(null),
    /** Institutes and students share this section; its switch picks which one shows. */
    institutes: useRef<HTMLDivElement>(null),
    sample: useRef<HTMLDivElement>(null),
    predictor: useRef<HTMLDivElement>(null),
    programmes: useRef<HTMLDivElement>(null),
    faculty: useRef<HTMLDivElement>(null),
    pricing: useRef<HTMLDivElement>(null),
    faq: useRef<HTMLDivElement>(null),
    contact: useRef<HTMLDivElement>(null),
  };

  const smoothScrollTo = useSectionScroll();
  useRevealOnScroll();
  useSpotlight();

  const handleScroll = () => {
    const pageYOffset = window.pageYOffset;
    
    // Back to top button visibility
    if (pageYOffset > 300) {
      setShowBackToTop(true);
    } else {
      setShowBackToTop(false);
    }

    // Active section highlighting
    let currentSection = 'home';
    NAV_LINKS.forEach((link) => {
      const ref = sectionRefs[link.href as keyof typeof sectionRefs];
      if (ref?.current) {
        const sectionTop = ref.current.offsetTop - 150; // Adjusted offset for better detection
        const sectionHeight = ref.current.offsetHeight;
        if (pageYOffset >= sectionTop && pageYOffset < sectionTop + sectionHeight) {
          currentSection = link.href;
        }
      }
    });
    setActiveSection(currentSection);
  };

  useEffect(() => {
    // At most one update per frame, however fast scroll events arrive.
    let frame = 0;
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(() => { frame = 0; handleScroll(); });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scrollToSection = (target: string) => {
    if (target === 'institutes' || target === 'students') setAudience(target);
    const id = target === 'students' ? 'institutes' : target;
    const ref = sectionRefs[id as keyof typeof sectionRefs];
    if (id === 'home') smoothScrollTo(0);
    else if (ref?.current) smoothScrollTo(ref.current);
  };

  const scrollToTop = () => smoothScrollTo(0);

  const enquire = (message: string) => {
    setEnquiry({ message, at: Date.now() });
    scrollToSection('contact');
  };

  return (
    <FeaturesContext.Provider value={features}>
    <div className="bg-canvas font-sans relative isolate overflow-x-hidden text-white">
      {/* Ambient glow from the top of the page */}
      <div className="fixed inset-0 -z-10 bg-[radial-gradient(circle_at_top_center,rgba(16,185,129,0.08),transparent_40%)] pointer-events-none"></div>
      
      <ScrollProgress />
      <Navbar activeSection={activeSection === 'institutes' ? audience : activeSection} scrollToSection={scrollToSection} />
      <main>
        <div ref={sectionRefs.home} id="home"><Hero scrollToSection={scrollToSection} /></div>
        <div ref={sectionRefs.how} id="how"><HowItWorks /></div>
        <div ref={sectionRefs.institutes} id="institutes"><Audience value={audience} onChange={setAudience} goTo={scrollToSection} /></div>
        <div ref={sectionRefs.sample} id="sample"><SampleTest onBookDemo={() => scrollToSection('contact')} /></div>
        {features.predictor && <div ref={sectionRefs.predictor} id="predictor"><Predictor /></div>}
        {features.parentReports && <Parents />}
        <div ref={sectionRefs.programmes} id="programmes"><Courses onEnquire={program => enquire(`Hi, I'd like to know more about the ${program} programme.`)} /></div>
        <Why />
        <div ref={sectionRefs.pricing} id="pricing"><Pricing onGetQuote={() => enquire("Hi, I'd like a quote for our school. Classes: \nNumber of students: ")} /></div>
        {features.proof && <Proof />}
        {SHOW_TEAM_SECTION && <div ref={sectionRefs.faculty} id="faculty"><Faculty /></div>}
        <div ref={sectionRefs.faq} id="faq"><Faq /></div>
        <div ref={sectionRefs.contact} id="contact"><Contact enquiry={enquiry} /></div>
      </main>
      <Footer scrollToSection={scrollToSection} />
      <button
        onClick={scrollToTop}
        aria-label="Back to top"
        tabIndex={showBackToTop ? 0 : -1}
        aria-hidden={!showBackToTop}
        className={`fixed bottom-6 right-6 sm:bottom-8 sm:right-8 z-50 rounded-full border border-emerald-300/40 bg-gradient-to-b from-emerald-400 to-emerald-500 p-3 text-gray-950 shadow-glow transition-all duration-500 ease-premium hover:-translate-y-1 hover:shadow-glow-lg active:scale-95 light:border-brand-deep/40 light:from-atlas-primary light:to-brand-deep light:text-on-accent light:shadow-[0_10px_24px_-10px_rgba(16,107,77,0.6)] ${focusRing} ${
          showBackToTop ? 'opacity-100 scale-100' : 'pointer-events-none opacity-0 scale-75 translate-y-4'
        }`}
      >
        <ChevronUpIcon className="h-6 w-6" />
      </button>
      {preview && (
        <p role="note" className="fixed bottom-4 left-4 z-50 max-w-[calc(100vw-7rem)] rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-bold text-gray-950 shadow-card-raised light:text-[#fff]">Admin preview: visitors don’t see this version</p>
      )}
    </div>
    </FeaturesContext.Provider>
  );
};

export default LandingPage;
