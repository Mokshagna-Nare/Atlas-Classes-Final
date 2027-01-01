import React from 'react';
import { ATLAS_LOGO } from '../../../components/brand';
import { Link } from 'react-router-dom';
import { CONTACT_EMAIL } from '../../../services/enquiries';
import { focusRing } from '../ui';

interface FooterProps {
  /** Scrolls within the home page. (A plain href="#contact" would be read as a route by the HashRouter.) */
  scrollToSection: (id: string) => void;
}

const linkCls = `inline-flex min-h-[44px] items-center rounded-md px-1 text-sm text-gray-400 transition-colors duration-200 hover:text-atlas-primary ${focusRing}`;

const Footer: React.FC<FooterProps> = ({ scrollToSection }) => {
  return (
    // In the light theme the footer is a navy brand island: the page closes on the brand's second colour.
    <footer data-theme="brand" className="relative bg-canvas py-12 border-t border-white/[0.06] light:border-transparent light:bg-[linear-gradient(180deg,#14213a,#0b1324)]">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/30 to-transparent" aria-hidden="true" />
      <div className="container mx-auto px-6">
        <div className="flex flex-col md:flex-row justify-between items-center gap-6">
             <div className="text-center md:text-left">
                <img
                    src={ATLAS_LOGO}
                    alt="Atlas Classes"
                    className="h-12 w-auto object-contain mb-4 mx-auto md:mx-0 opacity-80"
                />
                <p className="text-gray-400 text-sm">Empowering students from basics to brilliance.</p>
                <p className="mt-1 text-sm text-gray-400">Bellari, Karnataka, India · <a href={`mailto:${CONTACT_EMAIL}`} className={`rounded text-gray-300 hover:text-atlas-primary ${focusRing}`}>{CONTACT_EMAIL}</a></p>
            </div>
            <nav aria-label="Footer" className="flex flex-wrap justify-center items-center gap-x-5 gap-y-1">
                <button type="button" onClick={() => scrollToSection('home')} className={linkCls}>Home</button>
                <button type="button" onClick={() => scrollToSection('institutes')} className={linkCls}>For Institutes</button>
                <button type="button" onClick={() => scrollToSection('students')} className={linkCls}>For Students</button>
                <button type="button" onClick={() => scrollToSection('predictor')} className={linkCls}>Rank Predictor</button>
                <Link to="/careers" className={linkCls}>Careers</Link>
                <button type="button" onClick={() => scrollToSection('contact')} className={linkCls}>Book a Demo</button>
                <Link to="/login/admin" className={`${linkCls} !text-xs !text-gray-500 hover:!text-gray-300`}>Admin login</Link>
            </nav>
        </div>
        <div className="border-t border-white/[0.06] mt-8 pt-8 text-center text-gray-600 text-sm brand:border-white/10 brand:text-gray-500">
            <p>© {new Date().getFullYear()} Atlas Classes. All Rights Reserved.</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
