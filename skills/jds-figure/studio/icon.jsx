import React from 'react'

const paths = {
  sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  message: 'M6 4h12a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H9l-5 4v-5a3 3 0 0 1-1-2V7a3 3 0 0 1 3-3ZM8 9h8m-8 4h5',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  up: 'M12 20V4m-6 6 6-6 6 6',
  down: 'M12 4v16m-6-6 6 6 6-6',
  more: 'm8 10 4 4 4-4',
  forward: 'm9 6 6 6-6 6',
  follow: 'M3 14h12a5 5 0 0 0 0-10h-3M9 8l-6 6 6 6',
  edit: 'M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4M13 21h8',
  collaboration:
    'M3 7h5m4 0h9M3 17h10m4 0h4M12 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  folder: 'M3 5a1 1 0 0 1 1-1h6l2 3h8a1 1 0 0 1 1 1v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM3 10h18',
  journal: 'M5 18V5a2 2 0 0 1 2-2h12v18H7a2 2 0 0 1 0-4h12M9 7h6m-6 4h4',
  plan: 'M3 4h18v6H3zM3 14h7v6H3zM14 14h7v6h-7z',
  prompt: 'M9 17h6m-5 4h4M9 17c0-3-4-4-4-8a7 7 0 1 1 14 0c0 4-4 5-4 8',
  source: 'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h4',
  drafts: 'M3 5h7v14H3zM14 5h7v14h-7zM6 9h1m10 0h1',
  boards: 'M3 4h18v16H3zM9 4v16',
  settings: 'M3 4h18v16H3zM15 4v16',
  undo: 'M8 5 3 10l5 5M4 10h10a6 6 0 0 1 6 6v3',
  fit: 'M3 9V4h6m6 0h6v5M3 15v5h6m6 0h6v-5',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  moon: 'M20 14A9 9 0 0 1 10 4a9 9 0 1 0 10 10Z',
  text: 'M4 7V4h16v3M12 4v16M8 20h8',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  check: 'M3 12l6 6L21 5',
  close: 'M6 6l12 12m0-12L6 18',
  history: 'M3 10a9 9 0 1 1 2 8M3 4v6h6m3-3v6l4 2',
}
export function Icon({ name }) {
  return (
    <svg
      aria-hidden="true"
      width="17"
      height="17"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
      strokeLinecap="round"
      fill="none"
    >
      <path d={paths[name]} />
    </svg>
  )
}
