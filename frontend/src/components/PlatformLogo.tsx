// Font Awesome Free 6.7.2, see public/platforms/LICENSE.txt.
const icons = {
  instagram: 'instagram',
  facebook: 'facebook-f',
  linkedin: 'linkedin-in',
  google: 'google',
  tiktok: 'tiktok',
  youtube: 'youtube',
  threads: 'threads',
  telegram: 'telegram',
  whatsapp: 'whatsapp',
}

export type Platform = keyof typeof icons

export function PlatformLogo({ platform }: { platform: Platform }) {
  return (
    <span className={`platform-logo platform-${platform}`} aria-hidden="true">
      <img src={`/platforms/${icons[platform]}.svg`} alt="" width="22" height="22" />
    </span>
  )
}
