const HEIC_BRANDS = new Set(['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'hevm', 'hevs'])
const HEIF_BRANDS = new Set(['mif1', 'msf1'])
const AVIF_BRANDS = new Set(['avif', 'avis'])

export function getPhotoType(bytes: ArrayBuffer, declaredType: string): string {
  const header = new Uint8Array(bytes, 0, Math.min(bytes.byteLength, 256))
  const readBrand = (offset: number) => String.fromCharCode(...header.subarray(offset, offset + 4))

  if (header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) return 'image/jpeg'
  if (header[0] === 0x89 && readBrand(1) === 'PNG\r') return 'image/png'
  if (header.length < 16 || readBrand(4) !== 'ftyp') return declaredType

  const majorBrand = readBrand(8)
  const boxSize = new DataView(bytes).getUint32(0)
  const brands = [majorBrand]
  for (let offset = 16; offset + 4 <= Math.min(boxSize, header.length); offset += 4) {
    brands.push(readBrand(offset))
  }

  if (AVIF_BRANDS.has(majorBrand)) return 'image/avif'
  if (brands.some((brand) => HEIC_BRANDS.has(brand))) return 'image/heic'
  if (brands.some((brand) => AVIF_BRANDS.has(brand))) return 'image/avif'
  if (brands.some((brand) => HEIF_BRANDS.has(brand))) return 'image/heif'
  return declaredType
}
