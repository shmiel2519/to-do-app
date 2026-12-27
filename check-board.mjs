import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
process.env.PORT='3187'
delete process.env.PGPASSWORD
await import('./server.mjs')
const browser=await chromium.launch({channel:'msedge',headless:true,timeout:12000})
try{
const p=await browser.newPage()
p.setDefaultTimeout(4000)
p.on('pageerror',console.error)
await p.goto('http://127.0.0.1:3187')
await p.waitForSelector('article')
await p.click('#add')
await p.fill('[name=title]','Test task')
await p.click('form .primary')
await p.reload()
const card=p.locator('article').filter({hasText:'Test task'})
await card.dragTo(p.locator('.lane').nth(1))
await p.waitForSelector('.s1:has-text("Test task")')
await card.locator('.tick').click()
await p.click('#list')
await p.fill('#query','Test task')
assert.equal(await p.locator('article.s2').count(),1)
await card.click()
p.once('dialog',d=>d.accept())
await p.click('#remove')
assert.equal(await card.count(),0)
await p.reload()
await p.setViewportSize({width:360,height:800})
await p.waitForSelector('article')
assert(await p.evaluate(()=>document.documentElement.scrollWidth<=360))
console.log('Browser checks passed')
}finally{await browser.close()}
process.exit(0)
