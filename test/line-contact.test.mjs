import test from 'node:test';
import assert from 'node:assert/strict';
import {renderGuideHtml} from '../seo.mjs';

test('order guide uses the contact LINE link, falling back to LINE ID or contact section',()=>{
 const contact={name:'ติดต่อสอบถาม',extras:{lineUrl:'https://lin.ee/shop?a=1&b=2',lineId:'@shop'}};
 const guide=()=>renderGuideHtml({},[{extras:{lineId:'other'}},contact]);
 assert.ok(guide().includes('href="https://lin.ee/shop?a=1&amp;b=2" target="_blank" rel="noopener noreferrer">ติดต่อสอบถาม / แอด LINE'));
 delete contact.extras.lineUrl;
 assert.ok(guide().includes('href="https://line.me/R/ti/p/%40shop"'));
 assert.ok(renderGuideHtml({}).includes('href="#contact"'));
 assert.equal(renderGuideHtml({showGuide:false},[contact]),'');
});
