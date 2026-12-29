import React from 'react';
import * as G from '../../../../../components/appIcons';

export type IconComp = React.FC<{ className?: string }>;

export const I = {
  dots: G.EllipsisVerticalIcon,
  star: G.StarIcon,
  starSolid: G.StarIcon,
  share: G.UserGroupIcon,
  userPlus: G.UserPlusIcon,
  download: G.ArrowDownTrayIcon,
  eye: G.EyeIcon,
  move: G.FolderOpenIcon,
  copy: G.DocumentDuplicateIcon,
  link: G.LinkIcon,
  info: G.InformationCircleIcon,
  edit: G.PencilIcon,
  trash: G.TrashIcon,
  restore: G.ArrowUturnLeftIcon,
  upload: G.CloudArrowUpIcon,
  folderPlus: G.FolderPlusIcon,
  folderUp: G.ArrowUpTrayIcon,
  plus: G.PlusIcon,
  close: G.XIcon,
  check: G.CheckIcon,
  warning: G.ExclamationTriangleIcon,
  search: G.MagnifyingGlassIcon,
  sort: G.ArrowsUpDownIcon,
  zoomIn: G.MagnifyingGlassPlusIcon,
  zoomOut: G.MagnifyingGlassMinusIcon,
  external: G.ArrowTopRightOnSquareIcon,
  globe: G.GlobeAltIcon,
  lock: G.LockIcon,
  grid: G.Squares2X2Icon,
  list: G.ListBulletIcon,
  home: G.HomeIcon,
  clock: G.ClockIcon,
  chevronRight: G.ChevronRightIcon,
  chevronLeft: G.ChevronLeftIcon,
  chevronDown: G.ChevronDownIcon,
  folder: G.FolderIcon,
  pdf: G.DocumentTextIcon,
  image: G.PhotoIcon,
  video: G.FilmIcon,
  audio: G.MusicalNoteIcon,
  doc: G.DocumentTextIcon,
  sheet: G.TableCellsIcon,
  slides: G.PresentationChartBarIcon,
  text: G.DocumentTextIcon,
  code: G.CodeBracketIcon,
  archive: G.ArchiveBoxIcon,
  other: G.DocumentIcon,
  graph: G.ChartBarIcon,
  landscape: G.PhotoIcon,
};

/** An icon sized by its class. */
export const Ico: React.FC<{ i: IconComp; className?: string }> = ({ i: Icon, className = 'h-4 w-4' }) => (
  <Icon className={`shrink-0 ${className}`} />
);
