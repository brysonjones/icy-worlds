import {test,expect} from '@playwright/test'
import {readFileSync} from 'node:fs'

test('Data windows and jet directions are physically consistent',()=>{
  const data=JSON.parse(readFileSync('public/science/signals.json','utf8'))
  expect(data.star).toHaveLength(160)
  expect(Math.min(...data.star)).toBeCloseTo(89.57)
  for(const field of ['iss','vims']){
    const series=data[field]
    expect(series.every(([x,y])=>x>=0&&x<=1&&y>=0&&y<=1)).toBeTruthy()
    const peak=series.reduce((a,b)=>a[1]>b[1]?a:b)
    expect(Math.abs(.5-peak[0])).toBeLessThan(.1)
  }
  expect(data.vents).toHaveLength(21)
  for(const [x,z,...ray] of data.vents){
    expect(Math.max(Math.abs(x),Math.abs(z))).toBeLessThan(36)
    expect(Math.hypot(...ray)).toBeCloseTo(1,3)
  }
})

for(const width of [1440,320]){
  test('Thermal flight, tide, starlight and aurora at '+width,async({page})=>{
    test.setTimeout(50000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.setViewportSize({width,height:width===320?650:900})
    await page.goto('/#terrain')
    const see=async id=>{
      const root=page.locator('#'+id)
      await root.locator('figure').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
      await expect(root).toHaveAttribute('data-drawn','true')
      await expect(root.locator('.toggle')).toHaveAttribute('data-paused','')
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width)
    }
    await see('terrain')
    const ridge=page.locator('.landscape')
    const snapshots=new Set()
    for(const layer of ['heat','surface','relief']){
      await page.locator('[data-relief='+layer+']').click()
      await expect(page.locator('.scale')).toHaveAttribute('data-scale',layer)
      snapshots.add((await ridge.screenshot()).toString('base64'))
    }
    expect(snapshots.size).toBe(3)
    await page.locator('#viewpoint').click()
    await expect(page.locator('#viewpoint')).toHaveText('Return overhead')
    expect(snapshots.has((await ridge.screenshot()).toString('base64'))).toBe(false)
    await page.locator('#plume-axes').click()
    await expect(page.locator('#plume-axes')).toHaveAttribute('aria-pressed','false')
    await page.locator('#ridge').press('ArrowLeft')
    await see('tides')
    const tide=page.locator('#tides input')
    await tide.press('Home')
    await expect(tide).toHaveAttribute('aria-valuetext','0% of an orbit')
    await page.locator('#tides .toggle').click()
    await expect.poll(()=>tide.inputValue()).not.toBe('0')
    await tide.press('End')
    await expect(tide).toHaveAttribute('aria-valuetext','100% of an orbit')
    await see('starlight')
    const range=page.locator('#starlight input')
    await range.press('Home')
    await expect(page.locator('#transmission')).toHaveText('100.5%')
    await range.press('End')
    await expect(page.locator('#transmission')).toHaveText('99.7%')
    await see('aurora')
    const field=page.locator('#connection')
    const before=await field.screenshot()
    await field.press('ArrowRight')
    await expect.poll(async()=>!(await field.screenshot()).equals(before)).toBe(true)
    const audio=page.locator('#hiss')
    expect(await audio.evaluate(e=>e.paused)).toBe(true)
    await page.locator('#listen').click()
    await expect.poll(()=>audio.evaluate(e=>e.currentTime)).toBeGreaterThan(0)
    await page.locator('#tides').evaluate(e=>e.scrollIntoView({behavior:'instant'}))
    await expect(page.locator('#aurora')).not.toBeInViewport()
    await expect.poll(()=>audio.evaluate(e=>e.paused)).toBe(true)
    expect(errors).toEqual([])
  })
}

test('Terrain stays usable without WebGL',async({page})=>{
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(kind,...args){
      return kind==='webgl2'?null:original.call(this,kind,...args)
    }
  })
  await page.goto('/#terrain')
  await expect(page.locator('#ridge')).toHaveAttribute('data-ready','true')
  await expect(page.locator('#viewpoint')).toBeHidden()
  await expect(page.locator('#terrain figcaption')).toContainText('Overhead map')
  await page.locator('[data-relief=surface]').click()
  await expect(page.locator('.scale')).toHaveAttribute('data-scale','surface')
})
