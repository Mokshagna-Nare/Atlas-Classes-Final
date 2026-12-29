import React from 'react';
import { line } from '../../../../../components/icons8Line';

export type IconComp = React.FC<{ className?: string }>;

export const I = {
  dots: line.menu2,
  star: line.star,
  starSolid: line.starFilled,
  share: line.conference,
  userPlus: line.addUserMale,
  download: line.download,
  eye: line.visible,
  move: line.openedFolder,
  copy: line.copy,
  link: line.link,
  info: line.info,
  edit: line.edit,
  trash: line.trash,
  restore: line.undo,
  upload: line.uploadToCloud,
  folderPlus: line.addFolder,
  folderUp: line.upload,
  plus: line.plusMath,
  close: line.multiply,
  check: line.checkmark,
  warning: line.error,
  search: line.search,
  sort: line.genericSorting,
  zoomIn: line.zoomIn,
  zoomOut: line.zoomOut,
  external: line.externalLink,
  globe: line.globe,
  lock: line.lock,
  grid: line.grid2,
  list: line.list,
  home: line.home,
  clock: line.timeMachine,
  chevronRight: line.forward,
  chevronLeft: line.back,
  chevronDown: line.expandArrow,
  folder: line.folderInvoices,
  pdf: line.pdf,
  image: line.image,
  video: line.videoFile,
  audio: line.musicalNotes,
  doc: line.document,
  sheet: line.xls,
  slides: line.presentation,
  text: line.txt,
  code: line.code,
  archive: line.zip,
  other: line.file,
  graph: line.statistics,
  landscape: line.image,
};

/** An icon sized by its class. */
export const Ico: React.FC<{ i: IconComp; className?: string }> = ({ i: Icon, className = 'h-4 w-4' }) => (
  <Icon className={`shrink-0 ${className}`} />
);
