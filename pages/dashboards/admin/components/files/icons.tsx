import React from 'react';
// IconScout Unicons (line set), imported one by one so only these end up in the bundle.
import UilAngleDown from '@iconscout/react-unicons/icons/uil-angle-down';
import UilAngleLeft from '@iconscout/react-unicons/icons/uil-angle-left';
import UilAngleRight from '@iconscout/react-unicons/icons/uil-angle-right';
import UilApps from '@iconscout/react-unicons/icons/uil-apps';
import UilArchiveAlt from '@iconscout/react-unicons/icons/uil-archive-alt';
import UilBracketsCurly from '@iconscout/react-unicons/icons/uil-brackets-curly';
import UilCheck from '@iconscout/react-unicons/icons/uil-check';
import UilCloudUpload from '@iconscout/react-unicons/icons/uil-cloud-upload';
import UilCopy from '@iconscout/react-unicons/icons/uil-copy';
import UilDownloadAlt from '@iconscout/react-unicons/icons/uil-download-alt';
import UilEllipsisV from '@iconscout/react-unicons/icons/uil-ellipsis-v';
import UilExclamationTriangle from '@iconscout/react-unicons/icons/uil-exclamation-triangle';
import UilExternalLinkAlt from '@iconscout/react-unicons/icons/uil-external-link-alt';
import UilEye from '@iconscout/react-unicons/icons/uil-eye';
import UilFile from '@iconscout/react-unicons/icons/uil-file';
import UilFileAlt from '@iconscout/react-unicons/icons/uil-file-alt';
import UilFileBlank from '@iconscout/react-unicons/icons/uil-file-blank';
import UilFileGraph from '@iconscout/react-unicons/icons/uil-file-graph';
import UilFileLandscapeAlt from '@iconscout/react-unicons/icons/uil-file-landscape-alt';
import UilFolder from '@iconscout/react-unicons/icons/uil-folder';
import UilFolderOpen from '@iconscout/react-unicons/icons/uil-folder-open';
import UilFolderPlus from '@iconscout/react-unicons/icons/uil-folder-plus';
import UilFolderUpload from '@iconscout/react-unicons/icons/uil-folder-upload';
import UilGlobe from '@iconscout/react-unicons/icons/uil-globe';
import UilHistory from '@iconscout/react-unicons/icons/uil-history';
import UilHouseUser from '@iconscout/react-unicons/icons/uil-house-user';
import UilImage from '@iconscout/react-unicons/icons/uil-image';
import UilInfoCircle from '@iconscout/react-unicons/icons/uil-info-circle';
import UilLinkH from '@iconscout/react-unicons/icons/uil-link-h';
import UilListUl from '@iconscout/react-unicons/icons/uil-list-ul';
import UilLockAlt from '@iconscout/react-unicons/icons/uil-lock-alt';
import UilMusic from '@iconscout/react-unicons/icons/uil-music';
import UilPen from '@iconscout/react-unicons/icons/uil-pen';
import UilPlus from '@iconscout/react-unicons/icons/uil-plus';
import UilPresentation from '@iconscout/react-unicons/icons/uil-presentation';
import UilRedo from '@iconscout/react-unicons/icons/uil-redo';
import UilSearch from '@iconscout/react-unicons/icons/uil-search';
import UilSearchMinus from '@iconscout/react-unicons/icons/uil-search-minus';
import UilSearchPlus from '@iconscout/react-unicons/icons/uil-search-plus';
import UilSortAmountDown from '@iconscout/react-unicons/icons/uil-sort-amount-down';
import UilStar from '@iconscout/react-unicons/icons/uil-star';
import UilTable from '@iconscout/react-unicons/icons/uil-table';
import UilTimes from '@iconscout/react-unicons/icons/uil-times';
import UilTrashAlt from '@iconscout/react-unicons/icons/uil-trash-alt';
import UilUserPlus from '@iconscout/react-unicons/icons/uil-user-plus';
import UilUsersAlt from '@iconscout/react-unicons/icons/uil-users-alt';
import UilVideo from '@iconscout/react-unicons/icons/uil-video';
import UisStar from '@iconscout/react-unicons-solid/icons/uis-star';

export type IconComp = React.ComponentType<any>;

export const I = {
  // actions
  dots: UilEllipsisV, star: UilStar, starSolid: UisStar, share: UilUsersAlt, userPlus: UilUserPlus, download: UilDownloadAlt,
  eye: UilEye, move: UilFolderOpen, copy: UilCopy, link: UilLinkH, info: UilInfoCircle, edit: UilPen, trash: UilTrashAlt,
  restore: UilRedo, upload: UilCloudUpload, folderPlus: UilFolderPlus, folderUp: UilFolderUpload, plus: UilPlus,
  close: UilTimes, check: UilCheck, warning: UilExclamationTriangle, search: UilSearch, sort: UilSortAmountDown,
  zoomIn: UilSearchPlus, zoomOut: UilSearchMinus, external: UilExternalLinkAlt, globe: UilGlobe, lock: UilLockAlt,
  // layout / navigation
  grid: UilApps, list: UilListUl, home: UilHouseUser, clock: UilHistory,
  chevronRight: UilAngleRight, chevronLeft: UilAngleLeft, chevronDown: UilAngleDown,
  // file types
  folder: UilFolder, pdf: UilFileAlt, image: UilImage, video: UilVideo, audio: UilMusic, doc: UilFileAlt, sheet: UilTable,
  slides: UilPresentation, text: UilFileBlank, code: UilBracketsCurly, archive: UilArchiveAlt, other: UilFile,
  graph: UilFileGraph, landscape: UilFileLandscapeAlt,
};

/** An IconScout icon sized by its class (CSS width/height win over the SVG's own size). */
export const Ico: React.FC<{ i: IconComp; className?: string }> = ({ i: Icon, className = 'h-4 w-4' }) => (
  <Icon className={`shrink-0 ${className}`} aria-hidden="true" focusable="false" />
);
