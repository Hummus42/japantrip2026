import manifest from '../data/photos.json'
export interface Photo { src: string; alt: string; author: string; license: string; licenseUrl: string; source: string; pos?: string; caption?: string }
const files = import.meta.glob('../assets/photos/*.jpg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const meta = manifest as Record<string, Omit<Photo, 'src'>>
/** A photo appears only when both the file and its credit exist. */
export const PHOTOS: Record<string, Photo> = Object.fromEntries(
  Object.entries(meta).flatMap(([k, m]) => { const src = files[`../assets/photos/${k}.jpg`]; return src ? [[k, { ...m, src }]] : [] }))
