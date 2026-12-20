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
    await expect(page.locator('#map-cite')).toHaveAttribute('href','#ref-3')
    await expect(page.locator('#encounter option')).toHaveCount(23)
    await expect(page.locator('#magnetic,#flybys,#data,#chart')).toHaveCount(0)
    await expect(page.locator('#references li')).toHaveCount(14)
    await expect(page.locator('section:not(#references) a[href^="https"]')).toHaveCount(0)
    expect(await page.locator('.cite').evaluateAll(links=>links.every(a=>
      document.querySelector(a.hash)?.id==='ref-'+a.textContent.slice(1,-1)
    ))).toBe(true)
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
  await page.locator('.mast-nav a[href="#references"]').click()
  await expect(page.locator('#references h2')).toBeInViewport()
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
  await page.locator('#cutaway').scrollIntoViewIfNeeded()
  await expect(page.locator('#cutaway')).toHaveAttribute('data-ready','true')
  await expect(page.locator('#globe')).toHaveAttribute('data-map','infrared')
})
test('Flyby source file retains all mission planning values',()=>{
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
  const craft=page.locator('.spacecraft')
  await page.locator('#probe').evaluate(img=>img.decode())
  await expect(globe).toHaveAttribute('data-encounter','E21')
  const initial=await craft.evaluate(e=>e.style.transform)
  await expect.poll(()=>craft.evaluate(e=>e.style.transform)).not.toBe(initial)
  await expect(page.locator('#map-note')).toContainText('Blended',{timeout:18000})
  await expect(globe).toHaveAttribute('data-map','infrared',{timeout:10000})
  await expect(globe).toHaveAttribute('data-encounter','E22',{timeout:23000})
  await expect(globe).toHaveAttribute('data-map','visible',{timeout:12000})
  await page.locator('[data-layer=infrared]').click()
  await expect(globe).toHaveAttribute('data-map','infrared')
  const paused=await craft.evaluate(e=>e.style.transform)
  await page.waitForTimeout(300)
  expect(await craft.evaluate(e=>e.style.transform)).toBe(paused)
  expect(errors).toEqual([])
})

test('Clean opening, Saturn alignment and target-facing spacecraft',async({page})=>{
  await page.goto('/')
  await expect(page.locator('#inspect,.tour,.destination,#viewer')).toHaveCount(0)
  const globe=page.locator('#globe')
  await expect(globe).toHaveAttribute('data-map','visible')
  const planet=page.locator('#sky-saturn')
  const initial=await planet.getAttribute('transform')
  await expect(planet).toHaveAttribute('opacity','1')
  await expect(page.locator('.spacecraft')).toHaveCSS('opacity','1')
  await globe.press('ArrowLeft')
  await expect.poll(()=>planet.getAttribute('transform')).not.toBe(initial)
  for(let i=0;i<5;i++) await globe.press('ArrowRight')
  await expect(planet).toHaveAttribute('opacity','0')
  await globe.press('Home')
  await expect(planet).toHaveAttribute('transform',initial)
  const pointing = await page.locator('.spacecraft').evaluate(craft=>{
    const transform = new DOMMatrix(getComputedStyle(craft).transform)
    const dx = craft.parentElement.clientWidth/2-transform.e
    const dy = craft.parentElement.clientHeight/2-transform.f
    // The dish faces up in the unrotated illustration.
    return (-transform.c*dx-transform.d*dy)/Math.hypot(dx,dy)
  })
  expect(pointing).toBeCloseTo(1,4)
})

test('Each reconstructed pass stays outside the sphere and brackets closest approach',()=>{
  const passes=JSON.parse(readFileSync('flights.json','utf8'))
  expect(passes.map(p=>p.id)).toEqual(Array.from({length:23},(_,i)=>'E'+i))
  for(const pass of passes) {
    const distance=pass.km.map(pt=>Math.hypot(...pt))
    const nearest=Math.min(...distance)
    expect(nearest).toBeGreaterThan(252)
    expect(nearest).toBeLessThan(5300)
    expect(Math.hypot(...pass.saturn)).toBeCloseTo(1,5)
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
    expect(sample(start+18.5).turn).toBeCloseTo(.5)
  }
})
