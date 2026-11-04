import test from 'node:test'
import assert from 'node:assert/strict'
import {validateContent,safeUrl} from '../shared/content.mjs'
const empty=()=>({siteKey:'lusion-portfolio',version:1,settings:{brandTitle:'Test',hero:{},contact:{},projects:{},seo:{},footer:{},navigation:[],socials:[]},projects:[],categories:[],world:[]})
test('empty published site is valid',()=>assert.equal(validateContent(empty(),'lusion-portfolio').projects.length,0))
test('another tenant cannot be rendered',()=>assert.throws(()=>validateContent({...empty(),siteKey:'unseen-portfolio'},'lusion-portfolio')))
test('malformed or unpublished content is rejected',()=>{assert.throws(()=>validateContent({...empty(),version:undefined},'lusion-portfolio'));assert.throws(()=>validateContent({...empty(),projects:null},'lusion-portfolio'))})
test('published project requires safe media and valid dimensions',()=>{const data=empty();data.projects=[{slug:'first-work',title:'First',description:'Copy',categories:[],cover:'https://example.com/cover.jpg',video:'',width:1920,height:1080}];assert.equal(validateContent(data,'lusion-portfolio').projects.length,1);data.projects[0].cover='javascript:alert(1)';assert.throws(()=>validateContent(data,'lusion-portfolio'))})
test('links reject script and protocol-relative URLs',()=>{for(const url of ['javascript:alert(1)','//evil.test','data:text/html,test'])assert.equal(safeUrl(url),'');assert.equal(safeUrl('/projects/'),'/projects/')})
