import {test,expect} from '@playwright/test'
import {readFileSync} from 'node:fs'

test('Saturn paths cover one revolution and meet the moon at each flyby',()=>{
  const {orbits} = JSON.parse(readFileSync('public/observations.json','utf8'))
  const flights = JSON.parse(readFileSync('flights.json','utf8'))
  expect(orbits.map(o=>o.id)).toEqual(flights.map(f=>f.id))
  for (const [i,{start,points,encounter}] of orbits.entries()) {
    const [,x,y,m,n] = points.find(p=>p[0]===encounter)
    const track = flights[i].km
    const nearest = Math.hypot(...track[(track.length-1)/2])
    expect(Math.hypot(x-m,y-n)).toBeLessThan(nearest+2)
    expect(Math.abs(Date.parse(flights[i].closestUTC)-Date.parse(start)-encounter*1000)).toBeLessThan(2)
    expect(points[0][1]).toBeGreaterThan(1000000)
    expect(points.at(-1)[1]).toBeGreaterThan(1000000)
    expect(points.filter((p,i)=>i && points[i-1][1]*p[1]<0)).toHaveLength(2)
    expect(points.every((p,i)=>!i || points[i-1][0]<p[0])).toBeTruthy()
  }
})

for(const width of [1440,320]){
  test('Orbit dropdown and interactive 3D views at '+width,async({page})=>{
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.setViewportSize({width,height:width===320?568:900})
    await page.goto('/')
    await expect(page.locator('#mission-date')).toHaveText('Oct 21, 2015')
    await page.locator('.explore').click()
    await expect(page.locator('#encounter')).toHaveValue('E21')
    await expect(page.locator('#encounter option')).toHaveCount(23)
    for(let i=0;i<23;i++){
      const id='E'+i
      await page.locator('#encounter').selectOption(id)
      await page.locator('#jump').click()
      await expect(page.locator('#elapsed')).toHaveText(id+' · Flyby')
      await expect(page.locator('#ship')).toHaveClass('meeting')
      const gap=await page.evaluate(()=>{
        const center=id=>document.querySelector(id).transform.baseVal.getItem(0).matrix
        const a=center('#ship'),b=center('#little-moon')
        return Math.hypot(a.e-b.e,a.f-b.f)
      })
      expect(gap).toBeLessThan(2)
    }
    await page.locator('#close-up').click()
    await expect(page.locator('#globe')).toHaveAttribute('data-encounter','E22')
    for(const id of ['cutaway','molecule','jets']){
      const canvas=page.locator('#'+id)
      await canvas.scrollIntoViewIfNeeded()
      await expect(canvas).toHaveAttribute('data-ready','true')
      const before=await canvas.screenshot()
      await canvas.press('ArrowLeft')
      await expect.poll(async()=>!(await canvas.screenshot()).equals(before)).toBe(true)
    }
    await page.locator('#pole').click()
    await expect(page.locator('#pole')).toHaveText('Side view')
    await page.locator('#fracture').selectOption('Baghdad')
    await expect(page.locator('#jet-count')).toHaveText(/^[0-9]+ jets$/)
    await expect(page.locator('#jet-count')).not.toHaveText('98 jets')
    await page.locator('#fracture').selectOption('')
    await expect(page.locator('#jet-count')).toHaveText('98 jets')
    await expect(page.locator('#film-toggle')).toHaveAttribute('aria-label','Play plume sequence')
    await expect(page.locator('#plume input,#compare,#frame-index')).toHaveCount(0)
    for(const [layer,phrase] of [['ice','1.5–5 km'],['rock','90 °C'],['ocean','25 million']]){
      await page.locator('[data-depth='+layer+']').click()
      await expect(page.locator('#depth-fact')).toContainText(phrase)
    }
    for(const [name,range] of [['Hydrogen','0.4–1.4%'],['Ammonia','0.4–1.3%'],['Carbon dioxide','0.3–0.8%'],['Methane','0.1–0.3%'],['Water vapor','96–99%']]){
      await page.getByRole('button',{name,exact:true}).click()
      await expect(page.locator('#gas-name')).toHaveText(name)
      await expect(page.locator('#amount')).toHaveText(range)
    }
    const play=page.locator('#orbit .play'),range=page.locator('#orbit input')
    await range.press('Home')
    await play.click()
    await expect.poll(()=>range.inputValue()).not.toEqual('0')
    await play.click()
    await expect(play).toHaveText('Play')
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width)
    expect(errors).toEqual([])
  })
}

test('Plume autoplays and stops when paused or outside the viewport',async({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.goto('/#plume')
  const film=page.locator('.film img')
  await page.locator('.film').scrollIntoViewIfNeeded()
  await film.evaluate(img=>img.decode())
  const position=()=>film.evaluate(img=>img.style.transform)
  const start=await position()
  await expect.poll(position).not.toBe(start)
  await page.getByLabel('Pause plume sequence').click()
  const paused=await position()
  await page.waitForTimeout(550)
  expect(await position()).toBe(paused)
  await page.getByLabel('Play plume sequence').click()
  await expect.poll(position).not.toBe(paused)
  await page.evaluate(()=>window.scrollTo({top:document.body.scrollHeight,behavior:'instant'}))
  await page.waitForTimeout(400)
  const stopped=await position()
  await page.waitForTimeout(550)
  expect(await position()).toBe(stopped)
  await page.locator('.film').scrollIntoViewIfNeeded()
  await expect.poll(position).not.toBe(stopped)
  await page.emulateMedia({reducedMotion:'reduce'})
  await expect(page.getByLabel('Play plume sequence')).toBeVisible()
})


test('Legacy links land on the relevant views',async({page})=>{
  for (const [legacy,current] of [['flybys','orbit'],['data','references']]){
    await page.goto('/?link='+legacy+'#'+legacy)
    await expect(page).toHaveURL(new RegExp('#'+current+'$'))
    await expect(page.locator('#'+current+' h2')).toBeInViewport()
  }
})
