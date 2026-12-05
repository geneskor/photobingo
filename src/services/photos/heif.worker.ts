import loadLibheif from 'libheif-js/libheif-wasm/libheif-bundle.mjs'
import { validatePhotoDimensions } from './dimensions'

export type HeifResult =
  | { source: ImageBitmap }
  | { error?: string }

const worker = self as unknown as {
  onmessage: (event: MessageEvent<ArrayBuffer>) => void
  postMessage: (result: HeifResult, transfer?: Transferable[]) => void
}

worker.onmessage = async ({ data: bytes }) => {
  try {
    const { HeifDecoder } = await loadLibheif()
    const [image] = new HeifDecoder().decode(new Uint8Array(bytes))
    if (!image) {
      worker.postMessage({})
      return
    }

    const width = image.get_width()
    const height = image.get_height()
    try {
      validatePhotoDimensions(width, height)
    } catch (error) {
      worker.postMessage({ error: error instanceof Error ? error.message : undefined })
      return
    }

    const data = await new Promise<Uint8ClampedArray<ArrayBuffer>>((resolve, reject) => {
      image.display({ data: new Uint8ClampedArray(width * height * 4), width, height }, (result) => {
        if (result) resolve(result.data)
        else reject(new Error('HEIF decode failed'))
      })
    })
    const source = await createImageBitmap(new ImageData(data, width, height))
    worker.postMessage({ source }, [source])
  } catch {
    worker.postMessage({})
  }
}
