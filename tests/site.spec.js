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
    await page.locator('#probe').evaluate(img=>img.decode())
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
    await page.getByLabel('Zoom in',{exact:true}).click()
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
    await expect(page.locator('.orbit,.halo')).toHaveCount(0)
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

test('Tour autoplays, blends layers, changes flyby and yields to manual input',async({page})=>{
  test.setTimeout(60000)
  await page.emulateMedia({reducedMotion:'no-preference'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto('/')
  const globe=page.locator('#globe')
  const scrub=page.locator('#scrub')
  const craft=page.locator('.spacecraft')
  await page.locator('#probe').evaluate(img=>img.decode())
  await expect(page.getByLabel('Pause tour')).toBeVisible()
  const initial=await craft.evaluate(e=>e.style.transform)
  await expect.poll(()=>craft.evaluate(e=>e.style.transform)).not.toBe(initial)
  await page.waitForFunction(()=>document.querySelector('#phase').textContent==='Closest approach',null,{timeout:12000})
  await expect(page.locator('#map-note')).toContainText('Blended',{timeout:18000})
  await expect(globe).toHaveAttribute('data-map','infrared',{timeout:10000})
  await expect(page.locator('#pass')).toHaveText('Cassini · E12',{timeout:23000})
  await expect(globe).toHaveAttribute('data-map','visible',{timeout:12000})
  await page.locator('[data-layer=infrared]').click()
  await expect(globe).toHaveAttribute('data-map','infrared')
  await expect(page.getByLabel('Play tour')).toBeVisible()
  const paused=await scrub.inputValue()
  await page.waitForTimeout(300)
  expect(await scrub.inputValue()).toBe(paused)
  await page.getByLabel('Play tour').click()
  await expect.poll(()=>scrub.inputValue()).not.toBe(paused)
  await globe.press('ArrowUp')
  await expect(page.getByLabel('Play tour')).toBeVisible()
  expect(errors).toEqual([])
})

test('Reduced motion, navigation, scrubbing and inspection',async({page})=>{
  await page.goto('/')
  await expect(page.getByLabel('Play tour')).toBeVisible()
  await page.locator('#probe').evaluate(img=>img.decode())
  for (const id of ['E12','E17','E5','E21']) {
    await page.getByLabel('Next encounter').click()
    await expect(page.locator('#pass')).toHaveText('Cassini · '+id)
    await page.locator('#scrub').evaluate(e=>{e.value=8000;e.dispatchEvent(new Event('input'))})
    await expect(page.locator('#scrub')).toHaveAttribute('aria-valuetext','Closest approach')
    await expect(page.locator('.spacecraft')).toHaveCSS('opacity','1')
    await expect(page.locator('#phase')).toHaveText('Closest approach')
    const pointing = await page.locator('.spacecraft').evaluate(craft=>{
      const transform = new DOMMatrix(getComputedStyle(craft).transform)
      const dx = craft.parentElement.clientWidth/2-transform.e
      const dy = craft.parentElement.clientHeight/2-transform.f
      // The dish faces up in the unrotated illustration.
      return (-transform.c*dx-transform.d*dy)/Math.hypot(dx,dy)
    })
    expect(pointing).toBeCloseTo(1,4)
  }
  await page.getByText('Inspect Cassini').click()
  const model=page.locator('#viewer canvas')
  await expect(model).toHaveAttribute('data-ready','true')
  const front=await model.screenshot()
  await model.press('ArrowLeft')
  await expect.poll(async()=>!(await model.screenshot()).equals(front)).toBe(true)
  await page.getByLabel('Zoom in on Cassini').click()
  await page.keyboard.press('Escape')
  await expect(page.locator('#viewer')).not.toBeVisible()
  await expect(page.getByLabel('Play tour')).toBeVisible()
})

test('Each reconstructed pass stays outside the sphere and brackets closest approach',()=>{
  const passes=JSON.parse(readFileSync('flights.json','utf8'))
  expect(passes.map(p=>p.id)).toEqual(['E21','E12','E17','E5'])
  for(const pass of passes) {
    const distance=pass.km.map(pt=>Math.hypot(...pt))
    const nearest=Math.min(...distance)
    expect(nearest).toBeGreaterThan(252)
    expect(nearest).toBeLessThan(330)
    expect(distance.indexOf(nearest)).toBe((distance.length-1)/2)
  }
})

test('Each flyby stays in one frame and moves forward along its projected path',async()=>{
  const {sample,projection,interval,cycle}=await import('../tour.js')
  for(let start=0;start<cycle;start+=interval){
    const view=sample(start)
    const project=projection({...view,zoom:.9})
    const [ax,ay]=project(view.position)
    const [bx,by]=project(sample(start+16).position)
    let previous=-Infinity
    for(let i=0;i<=160;i++){
      const frame=sample(start+i/10)
      expect([frame.yaw,frame.pitch]).toEqual([view.yaw,view.pitch])
      const [x,y]=project(frame.position)
      const along=(x-ax)*(bx-ax)+(y-ay)*(by-ay)
      expect(along).toBeGreaterThan(previous)
      previous=along
    }
    expect(sample(start+17.5).turn).toBeCloseTo(.5)
  }
})
