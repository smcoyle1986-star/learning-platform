import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { build } from "esbuild";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import { chromium } from "playwright";

// Exercise the actual menu and site CSS in a scrollable sidebar and native drawer.
const bundle = await build({
  stdin: { contents: `
    import React from 'react';
    import {createRoot} from 'react-dom/client';
    import {Pencil, Trash2} from 'lucide-react';
    import ActionMenu from './components/dashboard/workspace/ActionMenu';
    function App() {
      const drawer = React.useRef(null);
      const rows = <div>{Array.from({length: 40}, (_, i) =>
        <div key={i} style={{height:48,display:'flex',alignItems:'center',justifyContent:'space-between'}}>
          <span>Folder {i}</span><ActionMenu label={'Manage folder '+i} actions={[
            {label:'Rename folder',icon:Pencil,onSelect:()=>window.lastAction='rename '+i},
            {label:'Delete folder',icon:Trash2,destructive:true,onSelect:()=>window.lastAction='delete '+i}
          ]}/>
        </div>)}</div>;
      return <><header style={{height:110}}>Sticky header and tray</header>
        <aside id="desktop" style={{width:230,height:360,overflowY:'auto',borderRadius:16,border:'1px solid',display:'none'}}>{rows}</aside>
        <button id="open" onClick={()=>drawer.current.showModal()}>Open drawer</button>
        <dialog ref={drawer} style={{position:'fixed',left:0,top:0,margin:0,width:280,height:'100vh',maxHeight:'100vh',overflowY:'auto'}}>{rows}</dialog>
      </>;
    }
    createRoot(document.getElementById('root')).render(<App/>);
  `, resolveDir: process.cwd(), loader: "tsx" },
  bundle: true, write: false, platform: "browser", define: { "process.env.NODE_ENV": '"production"' }
});
const css = await postcss([tailwind()]).process(await readFile("app/globals.css", "utf8"), {from: resolve("app/globals.css")});
const html = `<!doctype html><html><head><link rel="stylesheet" href="/style.css"><style>
header{position:sticky;top:0;background:#eee;z-index:110}
@media(min-width:1024px){#desktop{display:block!important}#open{display:none}}
</style></head><body><div id="root"></div><script src="/app.js"></script></body></html>`;
const server = createServer((req, res) => {
  res.setHeader("Content-Type", req.url === "/app.js" ? "text/javascript" : req.url === "/style.css" ? "text/css" : "text/html");
  res.end(req.url === "/app.js" ? bundle.outputFiles[0].text : req.url === "/style.css" ? css.css : html);
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
let browser;
try {
  browser = await chromium.launch({ headless: true });
  for (const viewport of [{width:1440,height:900},{width:900,height:800},{width:390,height:700}]) {
    const page = await browser.newPage({viewport});
    await page.goto("http://127.0.0.1:" + server.address().port);
    const mobile = viewport.width < 1024;
    if (mobile) await page.locator("#open").click();
    const container = page.locator(mobile ? "dialog" : "#desktop");
    for (const index of [0, 20, 39]) {
      const trigger = container.getByRole("button", {name:"Manage folder " + index});
      await trigger.scrollIntoViewIfNeeded();
      await trigger.click();
      const menu = page.getByRole("menu", {name:"Manage folder " + index});
      await menu.waitFor();
      const bounds = await menu.boundingBox();
      assert(bounds && bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= viewport.width + 1 && bounds.y + bounds.height <= viewport.height + 1);
      const item = menu.getByRole("menuitem", {name:"Delete folder"});
      assert(await item.evaluate(el => {const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}), "menu must not be clipped");
      await page.keyboard.press("Escape");
      assert(await trigger.evaluate(el => el === document.activeElement));
      await trigger.press("ArrowDown");
      await page.waitForFunction(() => document.activeElement?.getAttribute("role") === "menuitem");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("Enter");
      assert.equal(await page.evaluate(() => window.lastAction), "delete " + index);
    }
    console.log("PASS folder menu scrolling and keyboard", viewport.width);
    await page.close();
  }
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
