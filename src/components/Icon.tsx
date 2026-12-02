import type { ReactNode, SVGProps } from 'react'

type IconName =
  | 'camera'
  | 'image'
  | 'arrow-left'
  | 'check'
  | 'pin'
  | 'x'
  | 'download'
  | 'trash'
  | 'replace'
  | 'share'
  | 'aperture'

const paths: Record<IconName, ReactNode> = {
  camera: (
    <>
      <path d="M5 6.5h2.5L9 4.5h6l1.5 2H19A2.5 2.5 0 0 1 21.5 9v8a2.5 2.5 0 0 1-2.5 2.5H5A2.5 2.5 0 0 1 2.5 17V9A2.5 2.5 0 0 1 5 6.5Z" />
      <circle cx="12" cy="12.75" r="3.25" />
    </>
  ),
  image: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <path d="m4 17 5-4 3 2.5 4.5-5 4.5 5.5" />
    </>
  ),
  'arrow-left': <path d="m11 5-7 7 7 7m-6.5-7H20" />,
  check: <path d="m5 12 4.5 4.5L19 7" />,
  pin: (
    <>
      <path d="M19 10c0 5.25-7 10-7 10s-7-4.75-7-10a7 7 0 1 1 14 0Z" />
      <circle cx="12" cy="10" r="2.25" />
    </>
  ),
  x: <path d="m6 6 12 12M18 6 6 18" />,
  download: <path d="M12 3.5v11m-4.5-4.5L12 14.5l4.5-4.5M4.5 16v2a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-2" />,
  trash: <path d="M4 6.5h16M9 6.5v-2h6v2M6.5 7l.8 12a1.5 1.5 0 0 0 1.5 1.5h6.4a1.5 1.5 0 0 0 1.5-1.5l.8-12M10 10.5v6m4-6v6" />,
  replace: <path d="m17 4 3.5 3.5L17 11m3.5-3.5H7a3 3 0 0 0-3 3m3 9.5-3.5-3.5L7 13m-3.5 3.5H17a3 3 0 0 0 3-3" />,
  share: <path d="M12 14V3m-4 4 4-4 4 4M7.5 10H6a2 2 0 0 0-2 2v6.5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V12a2 2 0 0 0-2-2h-1.5" />,
  aperture: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m14.7 3.5-5.8 9.8m-4.7-6 11.4 1.2M3.3 14.7l7-9.2m-5 12.7 5.8 2.4m6-1.5-6-9.9m9.2 1.4-5.4 7.3" />
    </>
  ),
}

type IconProps = Omit<SVGProps<SVGSVGElement>, 'name'> & { name: IconName }

export function Icon({ name, ...props }: IconProps) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {paths[name]}
    </svg>
  )
}

export default Icon
