import React from 'react';
// The app's one icon family: Heroicons solid (MIT licence, an npm dependency). Two sizes of the same
// drawings: the 24 px set on gradient tiles, the 20 px set for small symbols beside text.
// Use these in the portals and sign-in pages; don't hand-draw outline icons there.
import * as big from '@heroicons/react/24/solid';
import * as small from '@heroicons/react/20/solid';

export type IconComponent = React.FC<{ className?: string }>;

/**
 * [top, bottom] of a tile's gradient, one colour per kind of thing so the colour means something:
 * green = content and learning, blue = workspace and people, violet = tests, gold = insights,
 * grey = network, red = problems.
 */
const TONES = {
  emerald: ['#1fbf8a', '#05714f'],
  sky: ['#38aef0', '#0559a8'],
  violet: ['#9d7cf4', '#5327b0'],
  amber: ['#f7b53c', '#c97206'],
  rose: ['#fb7185', '#b3183e'],
  slate: ['#8493a8', '#3a4557'],
} as const;
export type TileTone = keyof typeof TONES;
/** `ownTone` is the colour the tile takes when none is given. */
export type TileComponent = React.FC<{ className?: string; tone?: TileTone }> & { ownTone?: TileTone };
/** The bright end of a tile's gradient, for light around it. */
export const toneLight = (tone: TileTone) => TONES[tone][0];

/** White symbol on a lit gradient. Size it with className. `Tile` is the 36 px+ size, `MiniTile` its small sibling. */
export const Tile: React.FC<{ icon: IconComponent; tone?: TileTone; className?: string }> = ({ icon: Icon, tone = 'emerald', className = '' }) => {
  const [top, bottom] = TONES[tone];
  const surface: React.CSSProperties = {
    backgroundImage: `radial-gradient(120% 80% at 50% 0%, rgba(255,255,255,0.28), transparent 60%), linear-gradient(165deg, ${top}, ${bottom})`,
    boxShadow: `inset 0 1px 0 rgba(255,255,255,0.42), inset 0 0 0 1px rgba(255,255,255,0.12), inset 0 -1px 0 rgba(0,0,0,0.18), 0 1px 2px rgba(0,0,0,0.25), 0 8px 16px -8px ${bottom}`,
  };
  return (
    <span aria-hidden="true" className={`inline-flex shrink-0 items-center justify-center rounded-[30%] text-[#fff] ${className}`} style={surface}>
      <Icon className="h-[58%] w-[58%]" />
    </span>
  );
};

/** The same tile for filters, chips and menu rows (about 20–32 px): bigger symbol, lighter shadow. */
export const MiniTile: React.FC<{ icon: IconComponent; tone?: TileTone; className?: string }> = ({ icon: Icon, tone = 'emerald', className = 'h-[22px] w-[22px]' }) => {
  const [top, bottom] = TONES[tone];
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-[30%] text-[#fff] ${className}`}
      style={{
        backgroundImage: `linear-gradient(165deg, ${top}, ${bottom})`,
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.35), inset 0 0 0 1px rgba(255,255,255,0.08), 0 1px 2px rgba(0,0,0,0.25)',
      }}
    >
      <Icon className="h-[64%] w-[64%]" />
    </span>
  );
};

const tile = (icon: IconComponent, ownTone: TileTone): TileComponent =>
  Object.assign(({ className, tone = ownTone }: { className?: string; tone?: TileTone }) => <Tile icon={icon} tone={tone} className={className} />, { ownTone });

export const TasksTile = tile(big.CheckCircleIcon, 'sky');
export const FolderTile = tile(big.FolderIcon, 'sky');
export const MailTile = tile(big.EnvelopeIcon, 'sky');
export const UploadTile = tile(big.CloudArrowUpIcon, 'emerald');
export const QuestionAnswerTile = tile(big.ChatBubbleLeftRightIcon, 'emerald');
export const BooksTile = tile(big.BookOpenIcon, 'emerald');
export const PrinterTile = tile(big.PrinterIcon, 'emerald');
export const SparklesTile = tile(big.SparklesIcon, 'emerald');
export const LaptopTile = tile(big.ComputerDesktopIcon, 'violet');
export const ChecklistTile = tile(big.ClipboardDocumentCheckIcon, 'violet');
export const ReviewTile = tile(big.ClipboardDocumentListIcon, 'emerald');
export const WarningShieldTile = tile(big.ShieldExclamationIcon, 'violet');
export const VerifiedShieldTile = tile(big.ShieldCheckIcon, 'emerald');
export const ChartTile = tile(big.ChartBarIcon, 'amber');
export const GrowthTile = tile(big.ArrowTrendingUpIcon, 'emerald');
export const InstituteTile = tile(big.BuildingLibraryIcon, 'slate');
export const PeopleTile = tile(big.UserGroupIcon, 'sky');
export const AddUserTile = tile(big.UserPlusIcon, 'emerald');
export const GraduationTile = tile(big.AcademicCapIcon, 'sky');
export const CertificateTile = tile(big.CheckBadgeIcon, 'violet');
export const PapersTile = tile(big.DocumentDuplicateIcon, 'violet');
export const SendTile = tile(big.PaperAirplaneIcon, 'violet');
export const HomeTile = tile(big.HomeIcon, 'emerald');
export const CardsTile = tile(big.CreditCardIcon, 'amber');
export const TargetTile = tile(big.ViewfinderCircleIcon, 'emerald');
export const TrophyTile = tile(big.TrophyIcon, 'emerald');

export const MailGlyph: IconComponent = small.EnvelopeIcon;
export const LockGlyph: IconComponent = small.LockClosedIcon;
export const NameTagGlyph: IconComponent = small.IdentificationIcon;
export const PhoneGlyph: IconComponent = small.PhoneIcon;
export const InstituteGlyph: IconComponent = small.BuildingLibraryIcon;

// Small symbols, drawn in the current text colour. Several keep the names of components/icons.tsx.
export {
  AcademicCapIcon, AdjustmentsHorizontalIcon, ArchiveBoxIcon, ArrowDownTrayIcon, ArrowDownTrayIcon as DownloadIcon,
  ArrowLeftIcon, ArrowPathIcon, ArrowRightIcon, ArrowRightStartOnRectangleIcon as LogoutIcon, ArrowTopRightOnSquareIcon,
  ArrowUpTrayIcon, ArrowUturnLeftIcon, ArrowsPointingOutIcon, ArrowsRightLeftIcon, ArrowsUpDownIcon, Bars3Icon as MenuIcon,
  BeakerIcon, BoltIcon, BookOpenIcon, BugAntIcon, BuildingLibraryIcon, BuildingOffice2Icon, CalendarDaysIcon, CameraIcon,
  ChartBarIcon, ChartPieIcon, CheckBadgeIcon, CheckCircleIcon, CheckIcon, ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, ChevronUpIcon,
  CircleStackIcon, ClipboardDocumentCheckIcon as ClipboardCheckIcon, ClipboardDocumentListIcon, ClipboardIcon, ClockIcon,
  CloudArrowUpIcon, CodeBracketIcon, Cog6ToothIcon, CreditCardIcon, CursorArrowRippleIcon, DocumentDuplicateIcon, DocumentIcon,
  DocumentTextIcon, EllipsisHorizontalCircleIcon, EllipsisVerticalIcon, EnvelopeIcon, ExclamationCircleIcon,
  ExclamationTriangleIcon, EyeIcon, EyeSlashIcon, FilmIcon, FlagIcon, FolderIcon, FolderOpenIcon, FolderPlusIcon, FunnelIcon,
  GlobeAltIcon, HeartIcon, HomeIcon, IdentificationIcon, InformationCircleIcon, KeyIcon, LinkIcon, ListBulletIcon,
  LockClosedIcon as LockIcon, MagnifyingGlassIcon, MagnifyingGlassMinusIcon, MagnifyingGlassPlusIcon, MicrophoneIcon, MinusIcon,
  MusicalNoteIcon, NoSymbolIcon, PauseCircleIcon, PencilIcon, PencilSquareIcon, PhotoIcon, PlusIcon, PresentationChartBarIcon,
  PuzzlePieceIcon, QueueListIcon, ShieldCheckIcon, SignalIcon, SparklesIcon, Squares2X2Icon, StarIcon, TableCellsIcon, TagIcon,
  RocketLaunchIcon, Square3Stack3DIcon, TrashIcon, TrophyIcon, UserGroupIcon, UserIcon, UserPlusIcon, UsersIcon, VariableIcon, XMarkIcon as XIcon,
} from '@heroicons/react/20/solid';
