import {test,expect} from '@playwright/test'
import {readFileSync} from 'node:fs'

test('Saturn paths cover one revolution and meet the moon at each flyby',()=>{
  const {orbits,magnetic} = JSON.parse(readFileSync('public/observations.json','utf8'))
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
  expect(magnetic.positions).toHaveLength(241)
  expect(magnetic.vectors).toHaveLength(241)
  expect(Math.hypot(...magnetic.positions[120])).toBeCloseTo(297.4,0)
  expect(magnetic.vectors.every((v,i)=>Math.abs(Math.hypot(...v)-magnetic.values[i])<.1)).toBe(true)
  expect(magnetic.values).toHaveLength(241)
  expect(Math.max(...magnetic.values)).toBe(337.41)
  expect(magnetic.values.indexOf(337.41)).toBe(117)
})

for(const width of [1440,320]){
  test('Linked orbit, field and plume controls at '+width,async({page})=>{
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
    for(const id of ['field','jets']){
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
    await page.locator('#peak').click()
    await expect(page.locator('#utc')).toHaveText('15:22:38.5 UTC')
    await expect(page.locator('#strength')).toHaveText('337.41 nT')
    await page.locator('#compare').click()
    await page.locator('.film img').evaluate(e=>e.decode())
    await expect(page.locator('#frame-index')).toHaveText('Frame 49 / 49')
    const last=await page.locator('.film').screenshot()
    await page.locator('#compare').click()
    await expect(page.locator('#frame-index')).toHaveText('Frame 1 / 49')
    expect(last.equals(await page.locator('.film').screenshot())).toBe(false)
    for(const id of ['plume','magnetic','orbit']){
      const play=page.locator('#'+id+' .play')
      const range=page.locator('#'+id+' input')
      await range.press('Home')
      await play.click()
      await expect.poll(()=>range.inputValue()).not.toEqual(await range.getAttribute('min'))
      await play.click()
      await expect(play).toHaveText('Play')
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width)
    expect(errors).toEqual([])
  })
}
