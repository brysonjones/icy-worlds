import {test,expect} from '@playwright/test'
import {readFileSync} from 'node:fs'

test('Saturn paths cover one revolution and meet the moon at each flyby',()=>{
  const {orbits,magnetic} = JSON.parse(readFileSync('public/observations.json','utf8'))
  const flights = JSON.parse(readFileSync('flights.json','utf8'))
  expect(orbits.map(o=>o.id)).toEqual(flights.map(f=>f.id))
  for (const [i,{start,points,encounter}] of orbits.entries()) {
    const [,x,y,m,n] = points.find(p=>p[0]===encounter)
    expect(Math.hypot(x-m,y-n)).toBeLessThan(330)
    expect(Math.abs(Date.parse(flights[i].closestUTC)-Date.parse(start)-encounter*1000)).toBeLessThan(2)
    expect(points[0][1]).toBeGreaterThan(1000000)
    expect(points.at(-1)[1]).toBeGreaterThan(1000000)
    expect(points.filter((p,i)=>i && points[i-1][1]*p[1]<0)).toHaveLength(2)
    expect(points.every((p,i)=>!i || points[i-1][0]<p[0])).toBeTruthy()
  }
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
    await page.getByLabel('Next encounter').click()
    await expect(page.locator('#pass')).toHaveText('Cassini · E12')
    await page.locator('.explore').click()
    await expect(page.locator('#orbit [aria-pressed=true]')).toHaveText('E12')
    for(const id of ['E12','E17','E21','E5']){
      await page.locator('#orbit .choices').getByText(id,{exact:true}).click()
      await page.locator('#jump').click()
      await expect(page.locator('#elapsed')).toHaveText(id+' · Flyby')
      await expect(page.locator('#ship')).toHaveClass('meeting')
    }
    await page.locator('#close-up').click()
    await expect(page.locator('#pass')).toHaveText('Cassini · E5')
    await expect(page.locator('#phase')).toHaveText('Closest approach')
    await page.locator('#closest').click()
    await expect(page.locator('#utc')).toHaveText('15:22:41.5 UTC')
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
