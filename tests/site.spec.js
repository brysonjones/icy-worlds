import {test,expect} from '@playwright/test'
import {readFileSync} from 'node:fs'

for(const [width,height] of [[1440,900],[1280,720],[1024,768],[768,1024],[390,844],[375,667],[320,568]]) {
  test('Explorer at '+width+' × '+height,async({page})=>{
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    await page.setViewportSize({width,height})
    await page.goto('/')
    await page.evaluate(()=>document.fonts.ready)
    const globe=page.locator('#globe')
    await expect(globe).toHaveAttribute('data-map','visible')
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width)
    expect(await page.locator('.explore').evaluate(e=>e.getBoundingClientRect().bottom)).toBeLessThanOrEqual(height+1)
    const halo=await page.locator('.halo').boundingBox()
    const note=await page.locator('#map-note').boundingBox()
    expect(note.y - halo.y - halo.height).toBeGreaterThanOrEqual(5)
    const box=await globe.boundingBox()
    const cx=box.x+box.width/2,cy=box.y+box.height/2
    // Compare the mapped surface, excluding the separate SVG print behind the globe.
    const snapshot=()=>page.screenshot({clip:{x:cx-50,y:cy-50,width:100,height:100}})
    const view=await snapshot()
    await globe.press('ArrowLeft')
    await expect.poll(async()=>!(await snapshot()).equals(view)).toBe(true)
    const turned=await snapshot()
    await page.mouse.move(cx,cy)
    await page.mouse.down()
    await page.mouse.move(cx+60,cy+20)
    await page.mouse.up()
    await expect.poll(async()=>!(await snapshot()).equals(turned)).toBe(true)
    const dragged=await snapshot()
    await page.getByLabel('Zoom in').click()
    await expect.poll(async()=>!(await snapshot()).equals(dragged)).toBe(true)
    await page.getByLabel('Reset view').click()
    await expect.poll(async()=> (await snapshot()).equals(view)).toBe(true)
    await page.getByRole('button',{name:'Infrared'}).click()
    await expect(globe).toHaveAttribute('data-map','infrared')
    await expect(page.locator('#map-note')).toContainText('fresher ice')
    await page.locator('.explore').click()
    await page.getByText('Plume chemistry').click()
    await expect(page.getByText('Gas samples',{exact:false})).toBeVisible()
    await page.getByText('Jump to flybys',{exact:false}).click()
    await expect(page.locator('.points button')).toHaveCount(23)
    await page.getByLabel('Next flyby').click()
    await expect(page.locator('output')).toContainText('169.0 km')
    await page.locator('.points button').last().click()
    await expect(page.locator('output')).toContainText('E22')
    expect(errors).toEqual([])
  })
}
test('Eclipse artwork and Glacier colors are consistent on old preview links', async ({page}) => {
  for (const url of ['/', '/?theme=eclipse', '/?theme=glacier']) {
    await page.goto(url)
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(222, 242, 239)')
    await expect(page.locator('.explore')).toHaveCSS('background-color', 'rgb(25, 73, 174)')
    await expect(page.locator('.orbit ellipse')).toHaveCount(2)
    await expect(page.locator('.halo circle')).toHaveCount(8)
    await expect(page.locator('.stars circle')).toHaveCount(46)
  }
  await page.locator('.mast-nav a[href="#flybys"]').click()
  await expect(page.locator('#flybys h2')).toBeInViewport()
})
test('No WebGL fallback',async({page})=>{
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      return type==='webgl2'?null:original.call(this,type,...args)
    }
  })
  await page.goto('/')
  await expect(page.locator('#globe')).toHaveAttribute('data-map','visible')
  await page.getByText('Infrared',{exact:true}).click()
  await expect(page.locator('#globe')).toHaveAttribute('data-map','infrared')
})
test('Flyby totals match the published analysis',()=>{
  const rows=readFileSync('public/flybys.csv','utf8').trim().split('\n').slice(1).map(row=>row.split(','))
  expect(rows).toHaveLength(23)
  expect(rows.filter(r=>Number(r[2])<50)).toHaveLength(6)
  expect(Math.min(...rows.map(r=>Number(r[2])))).toEqual(24.6)
})
