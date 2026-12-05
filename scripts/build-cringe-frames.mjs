/*
 * Builds the Design Cringe-meter redesign images (the v2 sections of the case
 * and its cover) from the screens the CringeDesign project handed over.
 *
 *   node scripts/build-cringe-frames.mjs
 *
 * Sources live in src/assets/cases/src/design-cringe/ and are never imported
 * by the app. They are copies of CringeDesign's design/case/img/ (read only):
 * phone screens 375×812 shot from the working widget on mocked server
 * answers, Figma frames (02, 06, 13) and the 4:5 share cards (07-*). The
 * interface is in Russian, so EN and RU use the same files.
 *
 * Output goes to src/assets/cases/design-cringe/.
 */
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import sharp from 'sharp'

const root = fileURLToPath(new URL('../', import.meta.url))
const sourceDir = path.join(root, 'src/assets/cases/src/design-cringe')
const outDir = path.join(root, 'src/assets/cases/design-cringe')

// A phone screen's corner, as on a 390-wide frame.
const CORNER = 44
const WEBP = { quality: 86, effort: 6 }

// The top screen (812 tall) of a phone shot, or the whole of it.
async function screen(name, width, { top = true } = {}) {
  const image = sharp(path.join(sourceDir, `${name}.png`))
  const meta = await image.metadata()
  const height = top ? Math.min(meta.height, Math.round((meta.width * 812) / 375)) : meta.height
  const scaled = await image
    .extract({ left: 0, top: 0, width: meta.width, height })
    .resize({ width })
    .png()
    .toBuffer()
  const { height: h } = await sharp(scaled).metadata()
  const radius = Math.round((CORNER * width) / 390)
  const mask = Buffer.from(
    `<svg width="${width}" height="${h}"><rect width="${width}" height="${h}" rx="${radius}" ry="${radius}"/></svg>`,
  )
  const outline = Buffer.from(
    `<svg width="${width}" height="${h}"><rect x="0.5" y="0.5" width="${width - 1}" height="${h - 1}" rx="${radius}" ry="${radius}" fill="none" stroke="rgba(13,17,23,0.14)"/></svg>`,
  )
  return sharp(scaled)
    .composite([
      { input: mask, blend: 'dest-in' },
      { input: outline, blend: 'over' },
    ])
    .png()
    .toBuffer()
}

// A soft shadow under a rounded screen, as the other covers carry.
async function shadowed(buffer) {
  const { width, height } = await sharp(buffer).metadata()
  const pad = 70
  const radius = Math.round((CORNER * width) / 390)
  const shadow = Buffer.from(
    `<svg width="${width + pad * 2}" height="${height + pad * 2}"><filter id="b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="20"/></filter><rect x="${pad}" y="${pad + 18}" width="${width}" height="${height}" rx="${radius}" fill="rgb(13,17,23)" fill-opacity="0.2" filter="url(#b)"/></svg>`,
  )
  return {
    buffer: await sharp(shadow).composite([{ input: buffer, left: pad, top: pad }]).png().toBuffer(),
    pad,
  }
}

async function save(buffer, name) {
  const file = path.join(outDir, `${name}.webp`)
  const info = await sharp(buffer).webp(WEBP).toFile(file)
  console.log(`${name}.webp ${info.width}×${info.height} ${Math.round(info.size / 1024)} KB`)
}

await mkdir(outDir, { recursive: true })

// Cover and home card: the purple home in front, the 90% result behind it.
{
  const width = 410
  const front = await shadowed(await screen('01-glavnaya-fioletovaya', width))
  const back = await shadowed(await screen('04-rezultat-uzhas', width))
  const cover = await sharp({
    create: { width: 1352, height: 1220, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([
      { input: back.buffer, left: 698 - back.pad, top: 240 - back.pad },
      { input: front.buffer, left: 244 - front.pad, top: 140 - front.pad },
    ])
    .png()
    .toBuffer()
  await save(cover, 'cover')
}

// Phone screens for the rows and pairs, at the source's own width.
for (const name of [
  '01-glavnaya-fioletovaya',
  '03-zagruzka-ruletka',
  '04-rezultat-uzhas',
  '05-rezultat-srednij',
  '08-dialog-ostanovit',
  '09-oshibka-peregrelsya',
  '10-oshibka-net-interneta',
  '11-oshibka-ne-najden',
  '12-oshibka-obshchaya',
]) {
  await save(await screen(name, 375), name)
}

// Figma frames, as they are, on their own dark plates.
await save(await sharp(path.join(sourceDir, '02-personazhi-urovni.png')).png().toBuffer(), '02-personazhi-urovni')
await save(await sharp(path.join(sourceDir, '06-unikalnye-progressy.png')).png().toBuffer(), '06-unikalnye-progressy')
// From the UI kit, only its first row reads at a case's width: the whole cast
// of characters, from the hero to the error screens.
await save(
  await sharp(path.join(sourceDir, '13-ui-kit.png'))
    .extract({ left: 60, top: 70, width: 2960, height: 340 })
    .resize({ width: 1800 })
    .png()
    .toBuffer(),
  '13-ui-kit-cast',
)

// The share cards in a row, from the cleanest to the worst.
{
  const cards = [
    '07-share-card-clean',
    '07-share-card-almost',
    '07-share-card-hmm',
    '07-kartochka-podelitsya',
    '07-share-card-horror',
  ]
  const width = 560
  const height = 700
  const gap = 24
  const strip = await sharp({
    create: { width: cards.length * width + (cards.length - 1) * gap, height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite(
      await Promise.all(
        cards.map(async (name, index) => {
          const radius = 28
          const card = await sharp(path.join(sourceDir, `${name}.png`)).resize({ width, height }).png().toBuffer()
          const mask = Buffer.from(
            `<svg width="${width}" height="${height}"><rect width="${width}" height="${height}" rx="${radius}" ry="${radius}"/></svg>`,
          )
          return {
            input: await sharp(card).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer(),
            left: index * (width + gap),
            top: 0,
          }
        }),
      ),
    )
    .png()
    .toBuffer()
  await save(strip, '07-share-cards')
}
