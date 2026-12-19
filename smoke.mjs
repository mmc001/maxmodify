import {chromium} from '@playwright/test'
import {preview} from 'vite'
import assert from 'node:assert/strict'

const live=process.argv.includes('--live')
const server=live?null:await preview({preview:{host:'127.0.0.1',port:4173,strictPort:true}})
const url=live?'https://mmc001.github.io/maxmodify/':'http://127.0.0.1:4173/maxmodify/'
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'})
try {
  for(const width of [390,1440]){
    const page=await browser.newPage({viewport:{width,height:930}})
    page.setDefaultTimeout(8000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
    const response=await page.goto(url,{waitUntil:'networkidle'})
    assert.equal(response.status(),200)
    const click=name=>page.getByRole('button',{name,exact:true}).click()
    const check=text=>page.getByText(text,{exact:true}).waitFor()
    await check('Choose a simulator')
    assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
    if(process.env.CAPTURE)await page.screenshot({path:'node_modules/home'+width+'.png',fullPage:true})
    await click('Quick guide')
    await click('Close')
    await click('Launch IoT Simulator')
    await check('Fan off')
    await page.getByRole('slider').first().press('End')
    await check('Fan running')
    await click('Reset')
    await check('Fan off')
    await click('Close')
    await click('Launch Electrical Control Simulator')
    await click('Start')
    await check('Motor running')
    await click('Trip overload')
    await check('Overload tripped')
    assert(await page.getByRole('button',{name:'Start'}).isDisabled())
    await click('Reset relay')
    await check('Motor stopped')
    await click('Start')
    await click('Stop')
    await check('Motor stopped')
    assert.deepEqual(errors,[])
    console.log(url,width,'passed')
    await page.close()
  }
} finally{
  await browser.close()
  await server?.close()
}
