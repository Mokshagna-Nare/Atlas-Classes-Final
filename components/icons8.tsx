import React from 'react';
// Icons8 "Fluency System Filled" symbols. Used under their free licence: PNG up to 100 px, with a
// visible link to icons8.com on the pages that show them (<Icons8Credit />). Keep that link while
// these are in use.
import addUserMale from '../assets/icons8/add-user-male.png';
import badge from '../assets/icons8/badge.png';
import bankCards from '../assets/icons8/bank-cards.png';
import books from '../assets/icons8/books.png';
import comboChart from '../assets/icons8/combo-chart.png';
import conference from '../assets/icons8/conference.png';
import diploma from '../assets/icons8/diploma.png';
import documents from '../assets/icons8/documents.png';
import faq from '../assets/icons8/faq.png';
import folderInvoices from '../assets/icons8/folder-invoices.png';
import goal from '../assets/icons8/goal.png';
import graduationCap from '../assets/icons8/graduation-cap.png';
import home from '../assets/icons8/home.png';
import inspection from '../assets/icons8/inspection.png';
import laptop from '../assets/icons8/laptop.png';
import library from '../assets/icons8/library.png';
import lock from '../assets/icons8/lock.png';
import newPost from '../assets/icons8/new-post.png';
import ok from '../assets/icons8/ok.png';
import paperPlane from '../assets/icons8/paper-plane.png';
import phone from '../assets/icons8/phone.png';
import print from '../assets/icons8/print.png';
import securityChecked from '../assets/icons8/security-checked.png';
import sparkling from '../assets/icons8/sparkling.png';
import statistics from '../assets/icons8/statistics.png';
import testPassed from '../assets/icons8/test-passed.png';
import trophy from '../assets/icons8/trophy.png';
import uploadToCloud from '../assets/icons8/upload-to-cloud.png';
import warningShield from '../assets/icons8/warning-shield.png';

type IconComponent = React.FC<{ className?: string }>;

/** A symbol drawn in the current text colour (the PNG is used as a mask). */
export const glyph = (src: string): IconComponent => {
  const url = `url("${src}")`;
  const mask: React.CSSProperties = {
    maskImage: url, WebkitMaskImage: url,
    maskSize: 'contain', WebkitMaskSize: 'contain',
    maskRepeat: 'no-repeat', WebkitMaskRepeat: 'no-repeat',
    maskPosition: 'center', WebkitMaskPosition: 'center',
  };
  return ({ className = '' }) => <span aria-hidden="true" className={`block bg-current ${className}`} style={mask} />;
};

/**
 * [top, bottom] of a tile's gradient, one colour per kind of work so the colour means something:
 * green = content and learning, blue = workspace and people, violet = tests, gold = insights, grey = network.
 */
const TONES = {
  emerald: ['#1fbf8a', '#05714f'],
  sky: ['#38aef0', '#0559a8'],
  violet: ['#9d7cf4', '#5327b0'],
  amber: ['#f7b53c', '#c97206'],
  slate: ['#8493a8', '#3a4557'],
} as const;
export type TileTone = keyof typeof TONES;
export type TileComponent = React.FC<{ className?: string; tone?: TileTone }>;

/** App-style tile: white symbol on a lit gradient. Size it with className (e.g. "h-9 w-9"). */
const tile = (src: string, ownTone: TileTone): TileComponent => {
  const Glyph = glyph(src);
  return ({ className = '', tone = ownTone }) => {
    const [top, bottom] = TONES[tone];
    const surface: React.CSSProperties = {
      backgroundImage: `radial-gradient(120% 80% at 50% 0%, rgba(255,255,255,0.28), transparent 60%), linear-gradient(165deg, ${top}, ${bottom})`,
      boxShadow: `inset 0 1px 0 rgba(255,255,255,0.42), inset 0 0 0 1px rgba(255,255,255,0.12), inset 0 -1px 0 rgba(0,0,0,0.18), 0 1px 2px rgba(0,0,0,0.25), 0 8px 16px -8px ${bottom}`,
    };
    return (
      <span aria-hidden="true" className={`inline-flex items-center justify-center rounded-[30%] text-[#fff] ${className}`} style={surface}>
        <Glyph className="h-[58%] w-[58%]" />
      </span>
    );
  };
};

export const TasksTile = tile(ok, 'sky');
export const FolderTile = tile(folderInvoices, 'sky');
export const MailTile = tile(newPost, 'sky');
export const UploadTile = tile(uploadToCloud, 'emerald');
export const QuestionAnswerTile = tile(faq, 'emerald');
export const BooksTile = tile(books, 'emerald');
export const PrinterTile = tile(print, 'emerald');
export const SparklesTile = tile(sparkling, 'emerald');
export const LaptopTile = tile(laptop, 'violet');
export const ChecklistTile = tile(testPassed, 'violet');
export const ReviewTile = tile(inspection, 'emerald');
export const WarningShieldTile = tile(warningShield, 'violet');
export const VerifiedShieldTile = tile(securityChecked, 'emerald');
export const ChartTile = tile(comboChart, 'amber');
export const GrowthTile = tile(statistics, 'emerald');
export const InstituteTile = tile(library, 'slate');
export const PeopleTile = tile(conference, 'sky');
export const AddUserTile = tile(addUserMale, 'emerald');
export const GraduationTile = tile(graduationCap, 'sky');
export const CertificateTile = tile(diploma, 'violet');
export const PapersTile = tile(documents, 'violet');
export const SendTile = tile(paperPlane, 'violet');
export const HomeTile = tile(home, 'emerald');
export const CardsTile = tile(bankCards, 'amber');
export const TargetTile = tile(goal, 'emerald');
export const TrophyTile = tile(trophy, 'emerald');

export const MailGlyph = glyph(newPost);
export const LockGlyph = glyph(lock);
export const NameTagGlyph = glyph(badge);
export const PhoneGlyph = glyph(phone);
export const InstituteGlyph = glyph(library);

/** The link Icons8's free licence asks for. */
export const Icons8Credit: React.FC<{ className?: string; short?: boolean }> = ({ className = '', short }) => (
  <a
    href="https://icons8.com"
    target="_blank"
    rel="noopener noreferrer"
    aria-label="Icons by Icons8"
    className={`text-[11px] text-gray-500 transition-colors hover:text-gray-300 ${className}`}
  >
    {short ? 'Icons8' : 'Icons by Icons8'}
  </a>
);
