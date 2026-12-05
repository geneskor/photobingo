declare module 'libheif-js/libheif-wasm/libheif-bundle.mjs' {
  type Pixels = { data: Uint8ClampedArray<ArrayBuffer>; width: number; height: number }

  interface HeifImage {
    get_width(): number
    get_height(): number
    display(pixels: Pixels, callback: (result: Pixels | null) => void): void
  }

  export default function loadLibheif(): Promise<{
    HeifDecoder: new () => { decode(bytes: Uint8Array): HeifImage[] }
  }>
}
